"""보호자가 돌보는 분을 보는 API: 권한(404 · 403), 개인정보 숨김, 주보호자 넘기기, 알림 설정."""

import json
from datetime import date

import pytest
from django.db import connection
from django.test import Client
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from django.utils import timezone

from apps.accounts.models import Guardianship, HealthInfo
from apps.glucose.models import CgmSensor, GlucoseReading
from apps.schedules.models import Schedule

pytestmark = pytest.mark.django_db
SENIORS = reverse("care:seniors")
HEALTH_BODY = {"gender": "female", "height_cm": 158, "weight_kg": 56, "diabetes_type": "type2"}
PRIVATE = ("birth_date", "email", "address")


def url(name, link, *args):
    return reverse(f"care:{name}", args=[link.link_id, *args])


def logged_in(user):
    client = Client()
    client.force_login(user)
    return client


def send(client, method, path, body):
    return getattr(client, method)(path, body, content_type="application/json")


@pytest.fixture
def senior(django_user_model):
    return django_user_model.objects.create_user(
        "senior", password="x", role="senior", name="박순자", phone="01011112222", birth_date=date(1948, 3, 15),
        email="s@example.com", address="서울 마포구 월드컵로 12", postcode="03932",
    )


@pytest.fixture
def make_link(senior, django_user_model):
    def make(username, level, who=None, approved=True):
        guardian = django_user_model.objects.create_user(username, password="x", role="guardian", name=username)
        return Guardianship.objects.create(
            senior=who or senior, guardian=guardian, relation="딸", level=level, approved=approved,
            linked_at=timezone.now(),
        )

    return make


@pytest.fixture
def primary(make_link):
    return make_link("main", "primary")


@pytest.fixture
def general(make_link):
    return make_link("sub", "general")


def no_private(value):
    text = json.dumps(value, ensure_ascii=False)
    return all(f'"{key}"' not in text for key in PRIVATE) and "월드컵로" not in text


# 홈 카드 · 돌봄 목록


def test_seniors_list(senior, primary, general):
    Schedule.objects.create(member=senior, kind="meal", title="점심", date=timezone.localdate(), time="12:00")
    GlucoseReading.objects.create(
        member=senior, reading_source="manual", measured_at=timezone.now(), value_mg_dl=120, glucose_level="target"
    )
    CgmSensor.objects.create(member=senior, serial_no="S", connected_on=date(2026, 12, 1))
    data = logged_in(general.guardian).get(SENIORS).json()["seniors"]
    assert len(data) == 1
    row = data[0]
    assert (row["link_id"], row["name"], row["relation"], row["level"], row["phone"]) == (
        general.link_id, "박순자", "딸", "general", "010-1111-2222"
    )
    assert row["age"] >= 77
    assert [r["value_mg_dl"] for r in row["readings"]] == [120]
    assert [s["title"] for s in row["schedules"]] == ["점심"]
    assert (row["robot_connected"], row["sensor_connected"]) == (False, True)
    assert no_private(data)


def test_seniors_query_count_does_not_grow(senior, make_link, django_user_model):
    guardian = make_link("g", "primary").guardian
    client = logged_in(guardian)
    # 일정이 하나도 없으면 완료 기록 조회를 건너뛰므로 처음부터 하나 넣고 잰다
    Schedule.objects.create(member=senior, kind="meal", title="점심", date=timezone.localdate(), time="12:00")
    with CaptureQueriesContext(connection) as one:
        client.get(SENIORS)
    for n in range(4):
        other = django_user_model.objects.create_user(f"s{n}", password="x", role="senior")
        Guardianship.objects.create(senior=other, guardian=guardian, level="primary", approved=True, linked_at=timezone.now())
        Schedule.objects.create(member=other, kind="meal", title="점심", date=timezone.localdate(), time="12:00")
    with CaptureQueriesContext(connection) as five:
        assert len(client.get(SENIORS).json()["seniors"]) == 5
    assert len(five) == len(one)


def test_pending_link_is_not_shown(senior, make_link):
    pending = make_link("wait", None, approved=False)
    assert logged_in(pending.guardian).get(SENIORS).json() == {"seniors": []}
    assert logged_in(pending.guardian).get(url("health", pending)).status_code == 404


# 권한


@pytest.mark.parametrize("name", ["profile", "health", "readings", "sensor", "schedules", "guardians", "alert-settings"])
def test_others_link_is_not_found(primary, make_link, django_user_model, name):
    other_senior = django_user_model.objects.create_user("other", password="x", role="senior")
    others = make_link("stranger", "primary", who=other_senior)
    client = logged_in(primary.guardian)
    assert client.get(url(name, others)).status_code == 404
    assert Client().get(url(name, primary)).status_code == 401


def test_general_cannot_change(senior, primary, general):
    client = logged_in(general.guardian)
    CgmSensor.objects.create(member=senior, serial_no="S", connected_on=date(2026, 12, 1))
    schedule = Schedule.objects.create(member=senior, kind="meal", title="점심", date=date(2026, 12, 1), time="12:00")
    assert send(client, "put", url("health", general), HEALTH_BODY).status_code == 403
    assert send(client, "patch", url("sensor", general), {"wear_days": 10}).status_code == 403
    body = {"kind": "meal", "title": "x", "date": "2026-12-01", "time": "12:00"}
    assert send(client, "post", url("schedules", general), body).status_code == 403
    assert send(client, "patch", url("schedule", general, schedule.pk), {"title": "x"}).status_code == 403
    assert client.delete(url("schedule", general, schedule.pk)).status_code == 403
    assert send(client, "patch", url("alert-settings", general), {"mine": {"glucose": False}}).status_code == 403
    assert send(client, "post", url("hand-over", general), {"guardian_link_id": primary.link_id}).status_code == 403
    assert Schedule.objects.get().title == "점심" and not HealthInfo.objects.exists()


def test_general_reads_everything_but_profile(senior, primary, general):
    client = logged_in(general.guardian)
    assert client.get(url("profile", general)).status_code == 403
    for name in ("health", "readings", "sensor", "guardians", "alert-settings"):
        response = client.get(url(name, general))
        assert response.status_code == 200, name
        assert no_private(response.json()), name
    assert client.get(url("schedules", general), {"from": "2026-12-01", "to": "2026-12-31"}).status_code == 200


# 개인정보 (주보호자만)


def test_primary_reads_and_edits_profile(senior, primary):
    client = logged_in(primary.guardian)
    data = client.get(url("profile", primary)).json()
    assert data == {
        "name": "박순자",
        "phone": "010-1111-2222",
        "email": "s@example.com",
        "birth_date": "1948-03-15",
        "address": {"postcode": "03932", "road": "서울 마포구 월드컵로 12", "detail": ""},
    }
    body = {"name": "박순자2", "birth_date": "1948-03-16", "phone": "010-3333-4444", "email": "x@example.com",
            "address": {"detail": "101동"}}
    response = send(client, "patch", url("profile", primary), body)
    assert response.status_code == 200
    senior.refresh_from_db()
    assert (senior.name, senior.birth_date, senior.phone, senior.address_detail) == (
        "박순자2", date(1948, 3, 16), "01033334444", "101동"
    )
    # 이메일은 본인만 바꾼다
    assert senior.email == "s@example.com"
    assert send(client, "patch", url("profile", primary), {"birth_date": "2999-01-01"}).status_code == 400


def test_handed_over_primary_loses_profile_at_once(senior, primary, general):
    client = logged_in(primary.guardian)
    response = send(client, "post", url("hand-over", primary), {"guardian_link_id": general.link_id})
    assert response.status_code == 200
    me = [g for g in response.json()["guardians"] if g["is_me"]][0]
    assert me["level"] == "general"
    assert client.get(url("profile", primary)).status_code == 403
    assert logged_in(general.guardian).get(url("profile", general)).status_code == 200


@pytest.mark.parametrize("target", [None, "x", 99999, "self", "other_senior"])
def test_wrong_hand_over(senior, primary, general, make_link, django_user_model, target):
    if target == "self":
        target = primary.link_id
    elif target == "other_senior":
        target = make_link("o", "primary", who=django_user_model.objects.create_user("s2", password="x", role="senior")).link_id
    response = send(logged_in(primary.guardian), "post", url("hand-over", primary), {"guardian_link_id": target})
    assert response.status_code == 400
    primary.refresh_from_db()
    assert primary.level == "primary"


def test_guardians_list(senior, primary, general):
    rows = logged_in(general.guardian).get(url("guardians", general)).json()["guardians"]
    assert [(g["name"], g["level"], g["is_me"]) for g in rows] == [("main", "primary", False), ("sub", "general", True)]
    assert set(rows[0]) == {"link_id", "name", "relation", "level", "is_me"}


# 주보호자 수정


def test_primary_edits_health_sensor_schedules(senior, primary):
    client = logged_in(primary.guardian)
    assert client.get(url("health", primary)).json() is None
    assert send(client, "put", url("health", primary), HEALTH_BODY).json()["age"] >= 77
    assert client.get(url("sensor", primary)).json() is None
    CgmSensor.objects.create(member=senior, serial_no="S", connected_on=date(2026, 12, 1))
    assert send(client, "patch", url("sensor", primary), {"connected_on": "2026-12-10"}).json()["connected_on"] == "2026-12-10"
    body = {"kind": "hospital", "title": "내원", "date": "2026-12-20", "time": "10:00"}
    schedule_id = send(client, "post", url("schedules", primary), body).json()["schedule_id"]
    assert Schedule.objects.get().member == senior
    assert send(client, "patch", url("schedule", primary, schedule_id), {"title": "병원"}).json()["title"] == "병원"
    assert client.delete(url("schedule", primary, schedule_id)).status_code == 200


def test_schedule_of_other_senior_is_not_found(senior, primary, django_user_model):
    other = django_user_model.objects.create_user("s2", password="x", role="senior")
    schedule = Schedule.objects.create(member=other, kind="meal", title="점심", date=date(2026, 12, 1), time="12:00")
    assert logged_in(primary.guardian).delete(url("schedule", primary, schedule.pk)).status_code == 404


# 알림 설정


def test_alert_settings(senior, primary, general):
    client = logged_in(primary.guardian)
    assert client.get(url("alert-settings", primary)).json() == {
        "mine": {"glucose": True, "hospital": True, "missed": True},
        "senior": {"schedule": True, "measure": True},
    }
    response = send(client, "patch", url("alert-settings", primary), {"mine": {"glucose": False}, "senior": {"measure": False}})
    assert response.json() == {
        "mine": {"glucose": False, "hospital": True, "missed": True},
        "senior": {"schedule": True, "measure": False},
    }
    # 일반 보호자는 자기 값(처음엔 모두 켜짐)과 같은 분의 값을 읽기만
    assert logged_in(general.guardian).get(url("alert-settings", general)).json()["senior"]["measure"] is False


@pytest.mark.parametrize("body", [{"mine": {"glucose": "no"}}, {"mine": {"sound": True}}, {"mine": []}, "x"])
def test_wrong_alert_settings(primary, body):
    assert send(logged_in(primary.guardian), "patch", url("alert-settings", primary), body).status_code == 400


def test_my_device_settings(senior, primary):
    path = reverse("settings-alerts")
    for client in (logged_in(senior), logged_in(primary.guardian)):
        assert client.get(path).json() == {"all_off": False, "night_off": False}
        assert send(client, "patch", path, {"night_off": True}).json() == {"all_off": False, "night_off": True}
        assert send(client, "patch", path, {"volume": 1}).status_code == 400
        assert send(client, "patch", path, {"all_off": "yes"}).status_code == 400
    assert Client().get(path).status_code == 401
