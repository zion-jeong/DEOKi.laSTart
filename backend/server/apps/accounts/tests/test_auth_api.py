import pytest
from django.core.cache import cache
from django.test import Client
from django.urls import reverse

from apps.accounts.views import MAX_FAILURES

pytestmark = pytest.mark.django_db
ME, LOGIN, LOGOUT = reverse("auth:me"), reverse("auth:login"), reverse("auth:logout")
PASSWORD = "correct-pw-123"


@pytest.fixture(autouse=True)
def clear_cache():
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def user(django_user_model):
    return django_user_model.objects.create_user("senior", password=PASSWORD, role="senior")


def post_login(client, username="senior", password=PASSWORD, **extra):
    return client.post(
        LOGIN, {"username": username, "password": password}, content_type="application/json", **extra
    )


def test_login_me_logout(client, user):
    expected = {"id": user.pk, "username": "senior", "role": "senior"}
    assert client.get(ME).status_code == 401
    assert client.get(reverse("glucose-readings")).status_code == 401

    response = post_login(client)
    assert response.status_code == 200
    assert response.json() == expected
    assert response.cookies["sessionid"]["httponly"]
    assert client.get(ME).json() == expected
    assert client.get(reverse("glucose-readings")).status_code == 200

    assert client.post(LOGOUT).status_code == 200
    assert client.get(ME).status_code == 401


def test_failures_look_the_same(client, user, django_user_model):
    django_user_model.objects.create_user("inactive", password=PASSWORD, is_active=False)
    responses = [
        post_login(client, password="wrong"),
        post_login(client, username="nobody"),
        post_login(client, username="inactive"),
        post_login(client, username="a\x00b"),
    ]
    assert {r.status_code for r in responses} == {401}
    assert len({r.content for r in responses}) == 1
    assert "sessionid" not in client.cookies


@pytest.mark.parametrize(
    "body",
    ["", "not json", "[]", "{}", '{"username": "senior"}', '{"username": "senior", "password": 1}', b"\xff"],
)
def test_rejects_bad_body(client, user, body):
    assert client.post(LOGIN, body, content_type="application/json").status_code == 400


def test_methods(client):
    assert client.get(LOGIN).status_code == 405
    assert client.get(LOGOUT).status_code == 405


def test_blocks_repeated_failures(client, user):
    for _ in range(MAX_FAILURES):
        assert post_login(client, password="wrong").status_code == 401
    assert post_login(client).status_code == 429
    # 다른 주소에서 접속한 본인까지 막지는 않는다.
    assert post_login(Client(), REMOTE_ADDR="10.0.0.9").status_code == 200


def test_success_resets_failures(client, user):
    for _ in range(2):
        for _ in range(MAX_FAILURES - 1):
            assert post_login(client, password="wrong").status_code == 401
        assert post_login(client).status_code == 200


def test_csrf_through_vite_proxy(user, settings):
    """Vite 개발 서버가 Host를 유지해 넘길 때 쿠키의 토큰으로 로그인·로그아웃할 수 있다."""
    settings.ALLOWED_HOSTS = ["localhost"]
    client = Client(enforce_csrf_checks=True)
    origin = {"HTTP_HOST": "localhost:5173", "HTTP_ORIGIN": "http://localhost:5173"}

    assert post_login(client, **origin).status_code == 403
    client.get(ME, **origin)
    token = client.cookies["csrftoken"].value
    assert post_login(client, HTTP_X_CSRFTOKEN=token, **origin).status_code == 200

    assert client.post(LOGOUT, **origin).status_code == 403
    token = client.cookies["csrftoken"].value
    assert client.post(LOGOUT, HTTP_X_CSRFTOKEN=token, **origin).status_code == 200
