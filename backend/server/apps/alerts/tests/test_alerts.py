"""혈당 알림 규칙 · 연결 요청 알림 · 알림 목록/확인 API."""

from datetime import timedelta

import pytest
from django.test import Client
from django.urls import reverse
from django.utils import timezone

from apps.accounts.models import Guardianship
from apps.alerts.models import Alert
from apps.alerts.services import RESEND_TYPES, glucose_alerts
from apps.glucose import services as glucose_services
from apps.glucose.levels import level_for
from apps.glucose.models import GlucoseReading
from integrations.cgm.records import OUT_HIGH, OUT_LOW, CgmRecord

pytestmark = pytest.mark.django_db
LIST = reverse("alerts:list")
ME = reverse("auth:me")
READINGS = reverse("glucose-readings")


def logged_in(user):
    client = Client()
    client.force_login(user)
    return client


@pytest.fixture
def senior(django_user_model):
    return django_user_model.objects.create_user("senior", password="x", role="senior", name="김영희")


@pytest.fixture
def guardians(senior, django_user_model):
    """승인된 보호자 2명 + 승인 기다리는 보호자 1명."""
    made = []
    for n, approved in ((1, True), (2, True), (3, False)):
        guardian = django_user_model.objects.create_user(f"g{n}", password="x", role="guardian")
        Guardianship.objects.create(
            senior=senior,
            guardian=guardian,
            relation="딸",
            approved=approved,
            level=("primary" if n == 1 else "general") if approved else None,
        )
        made.append(guardian)
    return made


def add(senior, value, minutes_ago=0, out_of_range=None):
    reading = GlucoseReading.objects.create(
        member=senior,
        reading_source="cgm",
        measured_at=timezone.now() - timedelta(minutes=minutes_ago),
        value_mg_dl=value,
        glucose_level=level_for(value, out_of_range),
    )
    glucose_alerts(senior, [reading])
    return reading


def sent(guardian):
    return list(Alert.objects.filter(member=guardian).order_by("alert_id").values_list("alert_type", "message"))


# 혈당 규칙


def test_very_low_is_emergency_to_approved_guardians_only(senior, guardians):
    add(senior, 120, minutes_ago=10)
    add(senior, 48, minutes_ago=5)
    for guardian in guardians[:2]:
        assert sent(guardian) == [("emergency", "김영희님 혈당이 매우 낮아요 (48 mg/dL)")]
    assert sent(guardians[2]) == []


def test_out_low_without_value_is_emergency(senior, guardians):
    """수치가 없는 범위 밖 기록도 알린다."""
    add(senior, 120, minutes_ago=10)
    reading = add(senior, None, minutes_ago=5, out_of_range=OUT_LOW)
    assert sent(guardians[0]) == [("emergency", "김영희님 혈당이 측정 범위보다 낮아요")]
    assert Alert.objects.filter(reading=reading).count() == 2


def test_out_high_without_value_is_emergency(senior, guardians):
    add(senior, None, out_of_range=OUT_HIGH)
    assert sent(guardians[0]) == [("emergency", "김영희님 혈당이 측정 범위보다 높아요")]


def test_over_250_alerts_on_first_record_only(senior, guardians):
    add(senior, 200, minutes_ago=20)
    add(senior, 251, minutes_ago=15)
    add(senior, 300, minutes_ago=10)
    add(senior, None, minutes_ago=5, out_of_range=OUT_HIGH)  # 같은 '매우 높음' 단계
    assert sent(guardians[0]) == [("emergency", "김영희님 혈당이 매우 높아요 (251 mg/dL)")]


def test_250_is_not_very_high(senior, guardians):
    add(senior, 250)
    assert sent(guardians[0]) == []


@pytest.mark.parametrize(
    ("value", "name"),
    [(60, "낮음"), (120, "목표"), (200, "높음")],
)
def test_recovery_notice_from_very_high(senior, guardians, value, name):
    add(senior, 300, minutes_ago=10)
    add(senior, value, minutes_ago=5)
    messages = sent(guardians[0])
    assert messages[-1] == ("glucose", f"김영희님 혈당이 {name} 범위로 돌아왔어요 ({value} mg/dL)")


def test_only_emergency_and_sos_are_resent():
    assert RESEND_TYPES == {Alert.Type.EMERGENCY, Alert.Type.SOS}


def test_recovery_notice_from_very_low_and_again_later(senior, guardians):
    add(senior, None, minutes_ago=20, out_of_range=OUT_LOW)
    add(senior, 65, minutes_ago=15)
    add(senior, 70, minutes_ago=10)  # 낮음 → 목표: 위험 단계가 아니라 알림 없음
    add(senior, 50, minutes_ago=5)  # 다시 매우 낮음 → 다시 위급
    assert [t for t, _ in sent(guardians[0])] == ["emergency", "glucose", "emergency"]


def test_normal_stages_do_not_alert(senior, guardians):
    for minutes, value in ((20, 120), (15, 60), (10, 200), (5, 150)):
        add(senior, value, minutes_ago=minutes)
    assert sent(guardians[0]) == []


def test_old_records_do_not_alert(senior, guardians):
    add(senior, 40, minutes_ago=61)
    assert sent(guardians[0]) == []
    # 지난 기록도 단계 비교에는 쓴다: 이어지는 매우 낮음은 첫 기록이 아니다
    add(senior, 45, minutes_ago=5)
    assert sent(guardians[0]) == []


def test_no_guardian_no_alert(senior):
    add(senior, 40)
    assert not Alert.objects.exists()


def test_sync_alerts_once_for_new_records(senior, guardians):
    """측정기 동기화로 저장된 기록도 알리고, 같은 기록이 다시 와도 또 알리지 않는다."""
    now = timezone.now().replace(microsecond=0)
    records = [
        CgmRecord(now - timedelta(minutes=10), 120),
        CgmRecord(now - timedelta(minutes=5), None, OUT_LOW),
    ]
    assert glucose_services.save_cgm_records(senior, records) == 2
    assert glucose_services.save_cgm_records(senior, records) == 0
    assert sent(guardians[0]) == [("emergency", "김영희님 혈당이 측정 범위보다 낮아요")]


def test_manual_input_alerts(senior, guardians):
    response = logged_in(senior).post(READINGS, {"value_mg_dl": 45}, content_type="application/json")
    assert response.status_code == 201
    assert sent(guardians[0]) == [("emergency", "김영희님 혈당이 매우 낮아요 (45 mg/dL)")]


# 연결 요청


def test_link_request_alerts_senior_and_settles(senior, django_user_model):
    senior.link_code = "1234567890"
    senior.save()
    guardian = django_user_model.objects.create_user("g9", password="x", role="guardian", name="박민수")
    body = {"senior_name": "김영희", "code": "1234567890", "relation": "아들"}
    link_id = logged_in(guardian).post(reverse("links:links"), body, content_type="application/json").json()["link"][
        "link_id"
    ]
    alert = Alert.objects.get(member=senior)
    assert (alert.alert_type, alert.message, alert.confirmed_at) == (
        "link_request",
        "박민수님(아들)이 보호자 연결을 요청했어요",
        None,
    )
    assert logged_in(senior).get(ME).json()["unread_alerts"] == 1
    # 대기 요청을 모두 처리하면 확인한 것으로 둔다
    logged_in(senior).post(reverse("links:approve", args=[link_id]))
    alert.refresh_from_db()
    assert alert.confirmed_at


# 목록 · 확인 API


def test_list_and_confirm(senior, guardians):
    add(senior, 40)
    client = logged_in(guardians[0])
    data = client.get(LIST).json()
    assert data["unread_count"] == 1
    alert = data["alerts"][0]
    assert (alert["alert_type"], alert["confirmed_at"]) == ("emergency", None)
    assert client.get(ME).json()["unread_alerts"] == 1

    response = client.post(reverse("alerts:confirm", args=[alert["alert_id"]]))
    assert response.status_code == 200
    assert response.json()["alert"]["confirmed_at"]
    assert client.get(LIST).json()["unread_count"] == 0
    # 다른 보호자의 알림은 그대로
    assert logged_in(guardians[1]).get(LIST).json()["unread_count"] == 1


def test_cannot_see_or_confirm_others_alerts(senior, guardians):
    add(senior, 40)
    alert_id = Alert.objects.filter(member=guardians[0]).get().alert_id
    assert logged_in(guardians[2]).get(LIST).json()["alerts"] == []
    assert logged_in(guardians[2]).post(reverse("alerts:confirm", args=[alert_id])).status_code == 404
    assert Client().get(LIST).status_code == 401


def test_push_subscription_endpoint_unique(senior):
    from django.db import IntegrityError, transaction

    from apps.alerts.models import PushSubscription

    PushSubscription.objects.create(member=senior, endpoint="https://push.example/1", p256dh="k", auth="a")
    with pytest.raises(IntegrityError), transaction.atomic():
        PushSubscription.objects.create(member=senior, endpoint="https://push.example/1", p256dh="k", auth="a")
    senior.delete()
    assert not PushSubscription.objects.exists()
