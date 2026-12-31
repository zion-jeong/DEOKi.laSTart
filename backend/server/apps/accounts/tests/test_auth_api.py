import pytest
from django.core.cache import cache
from django.test import Client
from django.urls import reverse

from apps.accounts.login_limit import MAX_FAILURES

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
    expected = {"member_id": user.member_id, "username": "senior", "role": "senior", "name": "senior", "guardian_count": 0, "health_done": False, "address_done": False, "unread_alerts": 0}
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


def test_admin_login_is_limited(client, django_user_model):
    """앱과 관리자 화면은 시도 횟수를 함께 센다."""
    django_user_model.objects.create_superuser("boss", password=PASSWORD)
    url = reverse("admin:login")
    for _ in range(MAX_FAILURES):
        client.post(url, {"username": "boss", "password": "wrong"})
    assert client.post(url, {"username": "boss", "password": PASSWORD}).status_code == 200
    assert "sessionid" not in client.cookies
    assert post_login(client, username="boss").status_code == 429


def test_limit_uses_visitor_address_behind_proxy(client, user, settings):
    settings.BEHIND_PROXY = True
    for _ in range(MAX_FAILURES):
        post_login(client, password="wrong", HTTP_X_FORWARDED_FOR="203.0.113.1")
    assert post_login(client, HTTP_X_FORWARDED_FOR="203.0.113.1").status_code == 429
    # 방문자가 앞에 끼워 넣은 주소는 믿지 않는다.
    spoofed = "198.51.100.9, 203.0.113.1"
    assert post_login(client, HTTP_X_FORWARDED_FOR=spoofed).status_code == 429
    assert post_login(client, HTTP_X_FORWARDED_FOR="203.0.113.2").status_code == 200


def test_forwarded_address_is_ignored_without_proxy(client, user):
    for number in range(MAX_FAILURES):
        post_login(client, password="wrong", HTTP_X_FORWARDED_FOR=f"203.0.113.{number}")
    assert post_login(client, HTTP_X_FORWARDED_FOR="203.0.113.99").status_code == 429


def test_health(client):
    assert client.get(reverse("health")).json() == {"status": "ok"}


def test_login_through_https_proxy(user, settings):
    """Caddy가 HTTPS 요청을 HTTP로 넘겨도 배포 주소에서 로그인되고, 다른 사이트의 요청은 거절한다."""
    settings.ALLOWED_HOSTS = ["app.example.com"]
    settings.BEHIND_PROXY = True
    settings.SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    settings.CSRF_COOKIE_SECURE = settings.SESSION_COOKIE_SECURE = True
    client = Client(enforce_csrf_checks=True)
    proxy = {"HTTP_HOST": "app.example.com", "HTTP_X_FORWARDED_PROTO": "https"}

    client.get(ME, **proxy)
    headers = {"HTTP_X_CSRFTOKEN": client.cookies["csrftoken"].value, **proxy}
    assert post_login(client, HTTP_ORIGIN="https://evil.example", **headers).status_code == 403
    response = post_login(client, HTTP_ORIGIN="https://app.example.com", **headers)
    assert response.status_code == 200
    assert response.cookies["sessionid"]["secure"]
