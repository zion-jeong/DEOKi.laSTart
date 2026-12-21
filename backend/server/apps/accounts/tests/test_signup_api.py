from datetime import date

import pytest
from django.contrib.auth import get_user_model
from django.test import Client
from django.urls import reverse

from apps.accounts import views
from apps.accounts.models import LinkCode

pytestmark = pytest.mark.django_db
User = get_user_model()
ME = reverse("auth:me")
SIGNUP = reverse("auth:signup")
CHECK = reverse("auth:username-check")
FIND = reverse("auth:find-username")
VERIFY = reverse("auth:password-reset-verify")
RESET = reverse("auth:password-reset")
LOGIN = reverse("auth:login")


def form(**overrides):
    data = {
        "role": "senior",
        "username": "younghee01",
        "password": "deoki2026pw",
        "name": "김영희",
        "birth_date": "1950-03-01",
        "phone": "010-1234-5678",
        "email": "",
    }
    return {**data, **overrides}


def post(client, url, data):
    return client.post(url, data, content_type="application/json")


def test_senior_signup_logs_in_and_makes_link_code(client):
    response = post(client, SIGNUP, form())
    assert response.status_code == 200
    user = User.objects.get(username="younghee01")
    expected = {"id": user.pk, "username": "younghee01", "role": "senior", "name": "김영희", "guardian_count": 0}
    assert response.json() == expected
    assert client.get(ME).json() == expected
    assert user.phone == "01012345678"
    assert user.birth_date == date(1950, 3, 1)
    assert user.check_password("deoki2026pw")
    assert LinkCode.objects.filter(senior=user).exists()


def test_guardian_signup_has_no_senior_yet(client):
    response = post(client, SIGNUP, form(role="guardian", username="cheolsu12", email="a@example.com"))
    assert response.status_code == 200
    assert response.json()["linked_senior"] is None
    assert not LinkCode.objects.exists()


@pytest.mark.parametrize(
    "overrides",
    [
        {"role": "admin"},
        {"username": "Younghee"},
        {"username": "ab"},
        {"username": "김영희"},
        {"password": "12345678"},
        {"password": "onlyletters"},
        {"password": "password1"},  # 흔한 비밀번호
        {"password": 1234},
        {"name": " "},
        {"name": 3},
        {"phone": "02-123-4567"},
        {"birth_date": "1950-13-01"},
        {"birth_date": "2999-01-01"},
        {"email": "not-mail"},
    ],
)
def test_rejects_bad_signup(client, overrides):
    response = post(client, SIGNUP, form(**overrides))
    assert response.status_code == 400
    assert response.json()["detail"]
    assert not User.objects.exists()
    assert client.get(ME).status_code == 401


@pytest.mark.parametrize("body", ["", "[]", "not json"])
def test_rejects_bad_body(client, body):
    assert client.post(SIGNUP, body, content_type="application/json").status_code == 400


def test_username_taken(client, django_user_model):
    django_user_model.objects.create_user("younghee01", password="x")
    assert client.get(CHECK, {"username": "younghee01"}).json() == {"available": False}
    assert client.get(CHECK, {"username": "newname1"}).json() == {"available": True}
    assert client.get(CHECK, {"username": "No"}).json() == {"available": False}
    assert post(client, SIGNUP, form()).status_code == 400


def test_signup_needs_csrf_token():
    client = Client(enforce_csrf_checks=True)
    assert post(client, SIGNUP, form()).status_code == 403
    client.get(ME)
    response = client.post(
        SIGNUP, form(), content_type="application/json", HTTP_X_CSRFTOKEN=client.cookies["csrftoken"].value
    )
    assert response.status_code == 200


@pytest.fixture
def member(client):
    post(client, SIGNUP, form())
    client.post(reverse("auth:logout"))
    return User.objects.get(username="younghee01")


def test_find_username(client, member):
    response = post(client, FIND, {"name": "김영희", "phone": "01012345678"})
    assert response.status_code == 200
    assert response.json() == {
        "name": "김영희",
        "masked_username": "you*******",
        "joined_at": member.date_joined.astimezone().date().isoformat(),
        "role": "senior",
    }
    assert post(client, FIND, {"name": "김영희", "phone": "010-0000-0000"}).status_code == 404
    assert post(client, FIND, {"name": "김철수", "phone": "010-1234-5678"}).status_code == 404
    assert post(client, FIND, {"name": "김영희", "phone": "abc"}).status_code == 404


def test_password_reset(client, member):
    who = {"username": "younghee01", "name": "김영희", "phone": "010-1234-5678"}
    assert post(client, VERIFY, {**who, "name": "김철수"}).status_code == 400
    token = post(client, VERIFY, who).json()["token"]

    assert post(client, RESET, {"token": token, "password": "short1"}).status_code == 400
    assert post(client, RESET, {"token": token, "password": "newpass2026"}).status_code == 200
    assert post(client, LOGIN, {"username": "younghee01", "password": "newpass2026"}).status_code == 200
    # 같은 표로 한 번 더 바꿀 수 없다.
    assert post(client, RESET, {"token": token, "password": "again2026pw"}).status_code == 400


def test_password_reset_token_expires(client, member, monkeypatch):
    token = post(client, VERIFY, {"username": "younghee01", "name": "김영희", "phone": "01012345678"}).json()["token"]
    monkeypatch.setattr(views, "RESET_MAX_AGE", -1)
    assert post(client, RESET, {"token": token, "password": "newpass2026"}).status_code == 400
    assert post(client, RESET, {"token": "forged", "password": "newpass2026"}).status_code == 400


def test_admin_made_account_shows_family_name_first(client, django_user_model):
    user = django_user_model.objects.create_user(
        "jangmok", password="x", role="senior", first_name="장목", last_name="김"
    )
    client.force_login(user)
    assert client.get(ME).json()["name"] == "김장목"
