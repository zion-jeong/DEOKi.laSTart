from datetime import date

import pytest
from django.contrib.auth import get_user_model
from django.test import Client
from django.urls import reverse

from apps.accounts import views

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
    """사용자 가입 기본값. 보호자는 guardian_form()"""
    data = {
        "role": "senior",
        "username": "younghee01",
        "password": "deoki2026pw",
        "name": "김영희",
        "gender": "female",
        "phone": "010-1234-5678",
        "birth_date": "1950-03-01",
        "agreed": True,
        "health_agreed": True,
    }
    return {**data, **overrides}


def guardian_form(**overrides):
    data = {
        "role": "guardian",
        "username": "cheolsu12",
        "password": "deoki2026pw",
        "name": "김철수",
        "gender": "male",
        "phone": "010-2222-3333",
        "agreed": True,
    }
    return {**data, **overrides}


def post(client, url, data):
    return client.post(url, data, content_type="application/json")


def test_senior_signup_logs_in(client, fresh_member_numbers):
    response = post(client, SIGNUP, form())
    assert response.status_code == 200
    user = User.objects.get(username="younghee01")
    expected = {"member_id": "U0001", "username": "younghee01", "role": "senior", "name": "김영희", "guardian_count": 0, "health_done": False, "address_done": False, "unread_alerts": 0}
    assert response.json() == expected
    assert client.get(ME).json() == expected
    assert (user.phone, user.gender, user.birth_date) == ("01012345678", "female", date(1950, 3, 1))
    assert user.agreed_at and user.health_agreed_at
    assert not hasattr(user, "birth_year")
    assert user.check_password("deoki2026pw")
    # 연결 코드는 코드 화면을 열 때 만든다 (3분짜리)
    assert user.link_code is None


def test_guardian_signup(client, fresh_member_numbers):
    response = post(client, SIGNUP, guardian_form())
    assert response.status_code == 200
    assert response.json()["member_id"] == "G0001"
    assert response.json()["linked_senior"] is None
    user = User.objects.get(username="cheolsu12")
    assert (user.birth_date, user.link_code, user.health_agreed_at) == (None, None, None)


def test_member_ids_count_up_per_role(client, fresh_member_numbers):
    post(client, SIGNUP, form())
    post(client, SIGNUP, form(username="soonja01", phone="01011112222"))
    post(client, SIGNUP, guardian_form())
    assert sorted(User.objects.values_list("member_id", flat=True)) == ["G0001", "U0001", "U0002"]


def test_email_is_optional(client):
    """이메일은 선택. 넣으면 저장(비밀번호 찾기용), 비우면 빈 값."""
    assert post(client, SIGNUP, form(email=" a@example.com ")).status_code == 200
    assert User.objects.get().email == "a@example.com"
    assert post(client, SIGNUP, guardian_form()).status_code == 200
    assert User.objects.get(role="guardian").email == ""


def test_wrong_email_is_rejected(client):
    assert post(client, SIGNUP, form(email="not-an-email")).status_code == 400
    assert not User.objects.exists()


@pytest.mark.parametrize(
    "overrides",
    [
        {"role": "admin"},
        {"role": "care_worker"},
        {"username": " "},
        {"username": "a" * 21},
        {"password": "abc"},
        {"password": ""},
        {"password": 1234},
        {"name": " "},
        {"name": 3},
        {"name": "가" * 21},
        {"phone": "02-123-4567"},
        {"agreed": False},
        {"agreed": "true"},
        {"birth_date": ""},
        {"birth_date": "1950-13-01"},
        {"birth_date": "2999-01-01"},
        {"health_agreed": False},
    ],
)
def test_rejects_bad_senior_signup(client, overrides):
    response = post(client, SIGNUP, form(**overrides))
    assert response.status_code == 400
    assert response.json()["detail"]
    assert not User.objects.exists()
    assert client.get(ME).status_code == 401


@pytest.mark.parametrize(
    "overrides",
    [{"agreed": None}],
)
def test_rejects_bad_guardian_signup(client, overrides):
    assert post(client, SIGNUP, guardian_form(**overrides)).status_code == 400
    assert not User.objects.exists()


def test_guardian_does_not_need_senior_only_fields(client):
    # 보호자는 생년월일·출생연도·건강정보 동의 없이 가입한다. 보내도 저장하지 않는다.
    assert post(client, SIGNUP, guardian_form(birth_date="", birth_year=1975, health_agreed=False)).status_code == 200
    assert User.objects.get().birth_date is None


@pytest.mark.parametrize("body", ["", "[]", "not json"])
def test_rejects_bad_body(client, body):
    assert client.post(SIGNUP, body, content_type="application/json").status_code == 400


def test_username_taken(client, django_user_model):
    django_user_model.objects.create_user("younghee01", password="x", role="senior")
    assert client.get(CHECK, {"username": "younghee01"}).json() == {"available": False}
    assert client.get(CHECK, {"username": "newname1"}).json() == {"available": True}
    # 형식 제한은 없고 20자까지
    assert client.get(CHECK, {"username": "Younghee_김"}).json() == {"available": True}
    assert client.get(CHECK, {"username": "a" * 21}).json() == {"available": False}
    assert client.get(CHECK, {"username": ""}).json() == {"available": False}
    assert post(client, SIGNUP, form()).status_code == 400


def test_new_screen_rules(client):
    """12-31 프론트 전달: 아이디 형식 자유, 비밀번호 4글자 이상, 성별은 가입 때 안 받음."""
    data = form(username="Younghee_김", password="1234")
    del data["gender"]
    assert post(client, SIGNUP, data).status_code == 200
    user = User.objects.get()
    assert user.gender is None
    assert user.check_password("1234")


def test_old_screen_gender_is_kept_only_if_valid(client):
    assert post(client, SIGNUP, form(gender="M")).status_code == 200
    assert User.objects.get().gender is None
    assert post(client, SIGNUP, guardian_form(gender="male")).status_code == 200
    assert User.objects.get(role="guardian").gender == "male"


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

    assert post(client, RESET, {"token": token, "password": "abc"}).status_code == 400
    assert post(client, RESET, {"token": token, "password": "newpass2026"}).status_code == 200
    assert post(client, LOGIN, {"username": "younghee01", "password": "newpass2026"}).status_code == 200
    # 같은 표로 한 번 더 바꿀 수 없다.
    assert post(client, RESET, {"token": token, "password": "again2026pw"}).status_code == 400


def test_password_reset_token_expires(client, member, monkeypatch):
    token = post(client, VERIFY, {"username": "younghee01", "name": "김영희", "phone": "01012345678"}).json()["token"]
    monkeypatch.setattr(views, "RESET_MAX_AGE", -1)
    assert post(client, RESET, {"token": token, "password": "newpass2026"}).status_code == 400
    assert post(client, RESET, {"token": "forged", "password": "newpass2026"}).status_code == 400
