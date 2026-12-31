"""내 정보: 개인정보 · 건강 정보 · 비밀번호 변경 · 탈퇴."""

from datetime import date

import pytest
from django.core.cache import cache
from django.test import Client
from django.urls import reverse

from apps.accounts.models import Guardianship, HealthInfo, User
from apps.glucose.models import GlucoseReading

pytestmark = pytest.mark.django_db
PROFILE = reverse("auth:profile")
HEALTH = reverse("health-info")
PASSWORD = reverse("auth:password-change")
WITHDRAW = reverse("auth:withdraw")
ME = reverse("auth:me")


@pytest.fixture(autouse=True)
def clear_failures():
    cache.clear()


def logged_in(user):
    client = Client()
    client.force_login(user)
    return client


def send(client, method, url, body):
    return getattr(client, method)(url, body, content_type="application/json")


@pytest.fixture
def senior(django_user_model):
    return django_user_model.objects.create_user(
        "senior1", password="pw1234", role="senior", name="김영희", phone="01012345678", birth_date=date(1950, 3, 1),
        gender=None,
    )


@pytest.fixture
def guardian(django_user_model):
    return django_user_model.objects.create_user(
        "guard1", password="pw1234", role="guardian", name="김철수", phone="01022223333"
    )


# 개인정보


def test_senior_profile(senior):
    assert logged_in(senior).get(PROFILE).json() == {
        "username": "senior1",
        "name": "김영희",
        "phone": "010-1234-5678",
        "email": "",
        "birth_date": "1950-03-01",
        "address": None,
    }


def test_guardian_profile_has_no_birth_date_or_address(guardian):
    data = logged_in(guardian).get(PROFILE).json()
    assert "birth_date" not in data and "address" not in data


def test_patch_only_sent_fields(senior):
    client = logged_in(senior)
    response = send(client, "patch", PROFILE, {"phone": "010-9999-8888", "username": "hacker"})
    assert response.status_code == 200
    assert response.json()["phone"] == "010-9999-8888"
    senior.refresh_from_db()
    assert (senior.phone, senior.username, senior.name) == ("01099998888", "senior1", "김영희")


def test_address_save_partial_and_clear(senior):
    client = logged_in(senior)
    address = {"postcode": "03932", "road": "서울 마포구 월드컵로 12", "detail": "101동 1001호"}
    assert send(client, "patch", PROFILE, {"address": address}).json()["address"] == address
    assert logged_in(senior).get(ME).json()["address_done"] is True
    response = send(client, "patch", PROFILE, {"address": {"detail": "102동"}})
    assert response.json()["address"] == {**address, "detail": "102동"}
    # 우편번호 찾기를 못 불러와 직접 적으면 빈 우편번호
    assert send(client, "patch", PROFILE, {"address": {"postcode": ""}}).json()["address"]["postcode"] == ""
    assert send(client, "patch", PROFILE, {"address": None}).json()["address"] is None


@pytest.mark.parametrize(
    "body",
    [
        {"name": ""},
        {"name": "가" * 21},
        {"phone": "02-123-4567"},
        {"email": "nope"},
        {"birth_date": "2999-01-01"},
        {"birth_date": "1950/03/01"},
        {"address": {"postcode": "123", "road": "서울"}},
        {"address": {"road": ""}},
        {"address": "서울"},
        {"address": {"road": "가" * 201}},
    ],
)
def test_wrong_profile(senior, body):
    response = send(logged_in(senior), "patch", PROFILE, body)
    assert response.status_code == 400 and response.json()["detail"]
    senior.refresh_from_db()
    assert (senior.name, senior.phone, senior.address) == ("김영희", "01012345678", "")


def test_profile_needs_login():
    assert Client().get(PROFILE).status_code == 401


# 건강 정보

HEALTH_BODY = {
    "gender": "female",
    "height_cm": 158,
    "weight_kg": 56.4,
    "diabetes_type": "type2",
    "very_low": 54,
    "target_low": 70,
    "target_high": 180,
    "very_high": 250,
    "age": 10,
    "birth_date": "2000-01-01",
}


def test_health_is_null_until_saved(senior):
    response = logged_in(senior).get(HEALTH)
    assert response.status_code == 200 and response.json() is None


def test_save_health(senior):
    client = logged_in(senior)
    response = send(client, "put", HEALTH, HEALTH_BODY)
    assert response.status_code == 200
    data = response.json()
    # 나이는 생년월일로 계산, 보낸 age · birth_date는 무시
    assert data["age"] > 70 and "birth_date" not in data
    assert (data["gender"], data["height_cm"], data["weight_kg"], data["diabetes_type"]) == ("female", 158, 56, "type2")
    senior.refresh_from_db()
    assert senior.birth_date == date(1950, 3, 1) and senior.gender == "female"
    assert client.get(ME).json()["health_done"] is True
    # 다시 저장하면 바뀐다
    assert send(client, "put", HEALTH, {**HEALTH_BODY, "target_high": 160}).json()["target_high"] == 160
    assert HealthInfo.objects.count() == 1


@pytest.mark.parametrize(
    "change",
    [
        {"gender": None},
        {"gender": "x"},
        {"height_cm": 129},
        {"height_cm": 201},
        {"weight_kg": True},
        {"weight_kg": "56"},
        {"diabetes_type": "type3"},
        {"target_low": 54},
        {"target_high": 300},
        {"very_high": 501},
    ],
)
def test_wrong_health(senior, change):
    response = send(logged_in(senior), "put", HEALTH, {**HEALTH_BODY, **change})
    assert response.status_code == 400 and response.json()["detail"]
    assert not HealthInfo.objects.exists()


def test_only_senior_has_health(guardian):
    assert logged_in(guardian).get(HEALTH).status_code == 403
    assert Client().get(HEALTH).status_code == 401


def test_server_health_check_is_unchanged(client):
    assert client.get(reverse("health")).status_code == 200


# 비밀번호 변경


def test_password_change_keeps_login(senior):
    client = logged_in(senior)
    response = send(client, "post", PASSWORD, {"current_password": "pw1234", "password": "new1"})
    assert response.status_code == 200
    assert client.get(ME).status_code == 200
    senior.refresh_from_db()
    assert senior.check_password("new1")


@pytest.mark.parametrize(
    "body", [{"current_password": "wrong", "password": "new1"}, {"current_password": "pw1234", "password": "abc"}, {}]
)
def test_wrong_password_change(senior, body):
    assert send(logged_in(senior), "post", PASSWORD, body).status_code == 400
    senior.refresh_from_db()
    assert senior.check_password("pw1234")


def test_password_check_is_limited(senior):
    client = logged_in(senior)
    for _ in range(5):
        send(client, "post", PASSWORD, {"current_password": "wrong", "password": "new1"})
    response = send(client, "post", PASSWORD, {"current_password": "pw1234", "password": "new1"})
    assert response.status_code == 429


# 탈퇴


def test_senior_withdraw_deletes_records(senior, guardian):
    Guardianship.objects.create(senior=senior, guardian=guardian, approved=True, level="primary")
    GlucoseReading.objects.create(
        member=senior, reading_source="manual", measured_at="2026-12-01T00:00:00Z", value_mg_dl=100,
        glucose_level="target",
    )
    client = logged_in(senior)
    assert send(client, "post", WITHDRAW, {"password": "wrong"}).status_code == 400
    response = send(client, "post", WITHDRAW, {"password": "pw1234"})
    assert response.status_code == 200 and response.json()["detail"]
    assert client.get(ME).status_code == 401
    assert not User.objects.filter(username="senior1").exists()
    assert not GlucoseReading.objects.exists() and not Guardianship.objects.exists()


def test_guardian_withdraw_keeps_senior_and_hands_over(senior, guardian, django_user_model):
    other = django_user_model.objects.create_user("guard2", password="x", role="guardian")
    Guardianship.objects.create(senior=senior, guardian=guardian, approved=True, level="primary", linked_at="2026-12-01T00:00:00Z")
    Guardianship.objects.create(senior=senior, guardian=other, approved=True, level="general", linked_at="2026-12-02T00:00:00Z")
    assert send(logged_in(guardian), "post", WITHDRAW, {"password": "pw1234"}).status_code == 200
    assert User.objects.filter(username="senior1").exists()
    assert Guardianship.objects.get().level == "primary"
