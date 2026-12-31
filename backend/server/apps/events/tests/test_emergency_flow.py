"""응급 흐름: 덕이 자동 신고, 보호자 대신 취소, 처리 완료, 보호자 119 신고 기록, 알림 한 줄 값."""

from datetime import date

import pytest
from django.test import Client
from django.urls import reverse
from django.utils import timezone

from apps.accounts.models import Guardianship
from apps.alerts.models import Alert
from apps.events import emergency
from apps.events.models import EmergencySms, Event, EventLog
from apps.events.services import report_robot_emergency

pytestmark = pytest.mark.django_db
ALERTS = reverse("alerts:list")


def logged_in(user):
    client = Client()
    client.force_login(user)
    return client


def detail(event):
    return reverse("events:detail", args=[event.pk])


def cancel(client, event):
    return client.post(reverse("events:cancel", args=[event.pk]))


@pytest.fixture
def senior(django_user_model):
    return django_user_model.objects.create_user(
        "senior", password="x", role="senior", name="김영희", phone="01011112222", birth_date=date(1948, 1, 1),
        address="서울 마포구 월드컵로 12",
    )


@pytest.fixture
def guardians(senior, django_user_model):
    rows = []
    for name, level in (("최유민", "primary"), ("김철수", "general")):
        guardian = django_user_model.objects.create_user(name, password="x", role="guardian", name=name)
        rows.append(
            Guardianship.objects.create(
                senior=senior, guardian=guardian, relation="딸", level=level, approved=True, linked_at=timezone.now()
            )
        )
    return rows


@pytest.fixture
def sms(settings, monkeypatch):
    settings.SOLAPI_API_KEY = settings.SOLAPI_API_SECRET = "k"
    settings.SMS_FROM = settings.SMS_EMERGENCY_TO = "01099998888"
    sent = []

    class FakeClient:
        def __init__(self, *args):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def send(self, sender, to, text):
            sent.append(text)
            return "G1"

    monkeypatch.setattr(emergency, "SolapiClient", FakeClient)
    return sent


def auto_report(senior, capture):
    with capture(execute=True):
        event, _ = report_robot_emergency(senior, "fall", timezone.now().replace(microsecond=0), location="거실")
    return event


def sos(senior, capture):
    with capture(execute=True):
        response = logged_in(senior).post(reverse("events:sos"))
    return Event.objects.get(pk=response.json()["event_id"])


# 덕이 자동 신고


def test_auto_report_without_asking(senior, guardians, sms, django_capture_on_commit_callbacks):
    event = auto_report(senior, django_capture_on_commit_callbacks)
    assert len(sms) == 1 and "낙상 감지" in sms[0] and "서울 마포구 월드컵로 12" in sms[0]
    types = sorted(Alert.objects.values_list("member__username", "alert_type"))
    assert types == [("senior", "auto_report"), ("김철수", "emergency"), ("최유민", "emergency")]
    senior_alert = logged_in(senior).get(ALERTS).json()["alerts"][0]
    assert senior_alert["report"]["status"] == "sent" and senior_alert["event_id"] == event.pk


def test_same_auto_report_twice_is_once(senior, guardians, sms, django_capture_on_commit_callbacks):
    at = timezone.now().replace(microsecond=0)
    with django_capture_on_commit_callbacks(execute=True):
        first, created = report_robot_emergency(senior, "fall", at)
        second, again = report_robot_emergency(senior, "fall", at)
    assert (created, again, first.pk) == (True, False, second.pk)
    assert len(sms) == 1 and Alert.objects.count() == 3


def test_no_address_says_so(senior, guardians, sms, django_capture_on_commit_callbacks):
    senior.address = ""
    senior.save()
    event = auto_report(senior, django_capture_on_commit_callbacks)
    assert "주소: 주소 없음" in sms[0]
    primary = logged_in(guardians[0].guardian).get(detail(event)).json()
    assert primary["report"]["address"] == "주소 없음"


def test_no_demo_number_sends_nothing(senior, guardians, settings, django_capture_on_commit_callbacks):
    event = auto_report(senior, django_capture_on_commit_callbacks)
    assert EmergencySms.objects.get(event=event).status == "skipped"
    assert logged_in(guardians[0].guardian).get(detail(event)).json()["report"]["status"] == "failed"
    # 119 문자가 실패해도 보호자 알림은 간다
    assert Alert.objects.filter(alert_type="emergency").count() == 2


def test_senior_cannot_cancel_auto_report(senior, guardians, sms, django_capture_on_commit_callbacks):
    event = auto_report(senior, django_capture_on_commit_callbacks)
    assert cancel(logged_in(senior), event).status_code == 403


# 보호자 대신 취소


def test_general_guardian_cancels_for_senior(senior, guardians, sms, django_capture_on_commit_callbacks):
    event = auto_report(senior, django_capture_on_commit_callbacks)
    me = guardians[1].guardian
    with django_capture_on_commit_callbacks(execute=True):
        response = cancel(logged_in(me), event)
    assert response.status_code == 200 and response.json()["guardian_count"] == 1
    assert len(sms) == 2 and "보호자가 통화 후 취소함" in sms[1]
    # 취소한 사람을 뺀 모두에게 알림
    receivers = sorted(Alert.objects.filter(alert_type="sos_canceled").values_list("member__username", flat=True))
    assert receivers == ["senior", "최유민"]
    # 누가 취소했는지 사람마다
    mine = logged_in(me).get(detail(event)).json()["canceled"]
    assert (mine["by"], mine["name"], mine["is_me"]) == ("guardian", "김철수", True)
    others = logged_in(guardians[0].guardian).get(detail(event)).json()["canceled"]
    assert (others["by"], others["is_me"]) == ("guardian", False)
    assert logged_in(senior).get(detail(event)).json()["canceled"]["name"] == "김철수"
    log = logged_in(guardians[0].guardian).get(ALERTS).json()["alerts"][-1]["logs"][0]
    assert (log["kind"], log["by"], log["text"]) == ("canceled", "guardian", "김철수님이 통화 후 대신 신고를 취소했어요")


def test_user_cancel_shows_user(senior, guardians, sms, django_capture_on_commit_callbacks):
    event = sos(senior, django_capture_on_commit_callbacks)
    assert cancel(logged_in(senior), event).status_code == 200
    canceled = logged_in(guardians[0].guardian).get(detail(event)).json()["canceled"]
    assert (canceled["by"], canceled["name"], canceled["is_me"]) == ("user", "김영희", False)
    assert not Alert.objects.filter(member=senior, alert_type="sos_canceled").exists()


def test_cancel_twice_or_after_done_is_409(senior, guardians, sms, django_capture_on_commit_callbacks):
    event = sos(senior, django_capture_on_commit_callbacks)
    with django_capture_on_commit_callbacks(execute=True):
        assert cancel(logged_in(guardians[0].guardian), event).status_code == 200
        response = cancel(logged_in(guardians[1].guardian), event)
    assert response.status_code == 409 and response.json()["detail"]
    assert EventLog.objects.filter(kind="canceled").count() == 1
    assert len(sms) == 2 and Alert.objects.filter(alert_type="sos_canceled").count() == 2

    second = sos(senior, django_capture_on_commit_callbacks)
    alert = Alert.objects.get(event=second, member=guardians[0].guardian)
    logged_in(guardians[0].guardian).post(reverse("alerts:confirm", args=[alert.pk]))
    assert cancel(logged_in(guardians[1].guardian), second).status_code == 409


# 처리 완료 · 119 신고 기록


def test_confirm_is_done_for_everyone(senior, guardians, sms, django_capture_on_commit_callbacks):
    event = sos(senior, django_capture_on_commit_callbacks)
    alert = Alert.objects.get(event=event, member=guardians[0].guardian)
    assert logged_in(guardians[0].guardian).post(reverse("alerts:confirm", args=[alert.pk])).status_code == 200
    other = logged_in(guardians[1].guardian).get(ALERTS).json()["alerts"][0]
    assert [log["kind"] for log in other["logs"]] == ["done"]
    assert other["confirmed_at"] is None
    # 두 번째 보호자의 확인은 처리 완료를 또 만들지 않는다
    second = Alert.objects.get(event=event, member=guardians[1].guardian)
    logged_in(guardians[1].guardian).post(reverse("alerts:confirm", args=[second.pk]))
    assert EventLog.objects.filter(kind="done").count() == 1


def test_confirm_after_cancel_keeps_cancel(senior, guardians, sms, django_capture_on_commit_callbacks):
    event = sos(senior, django_capture_on_commit_callbacks)
    cancel(logged_in(senior), event)
    alert = Alert.objects.get(event=event, member=guardians[0].guardian, alert_type="sos")
    logged_in(guardians[0].guardian).post(reverse("alerts:confirm", args=[alert.pk]))
    assert not EventLog.objects.filter(kind="done").exists()


def test_senior_confirm_is_only_read(senior, guardians, sms, django_capture_on_commit_callbacks):
    event = auto_report(senior, django_capture_on_commit_callbacks)
    alert = Alert.objects.get(member=senior)
    logged_in(senior).post(reverse("alerts:confirm", args=[alert.pk]))
    assert not EventLog.objects.filter(event=event).exists()


def test_call_119_record(senior, guardians, sms, django_capture_on_commit_callbacks, settings):
    settings.SMS_EMERGENCY_TO = ""  # 문자 실패
    event = sos(senior, django_capture_on_commit_callbacks)
    url = reverse("events:call-119", args=[event.pk])
    assert logged_in(senior).post(url).status_code == 403
    assert Client().post(url).status_code == 401
    client = logged_in(guardians[1].guardian)
    assert client.post(url).status_code == 200
    client.post(url)
    assert EventLog.objects.filter(kind="reported_119").count() == 1
    assert logged_in(senior).get(detail(event)).json()["reported_119"] is True
    log = logged_in(guardians[0].guardian).get(ALERTS).json()["alerts"][0]["logs"][0]
    assert (log["kind"], log["text"]) == ("reported_119", "보호자 김철수님이 119에 신고했어요")
    cancel(logged_in(senior), event)
    assert client.post(url).status_code == 409


# 알림 한 줄 값


def test_alert_row_for_guardian(senior, guardians, sms, django_capture_on_commit_callbacks):
    auto_report(senior, django_capture_on_commit_callbacks)
    row = logged_in(guardians[1].guardian).get(ALERTS).json()["alerts"][0]
    assert row["senior"] == {"link_id": guardians[1].link_id, "name": "김영희", "relation": "딸", "phone": "010-1111-2222"}
    assert (row["place"], row["state"], row["source"], row["glucose"]) == ("거실", "넘어짐 감지", "덕이 카메라", None)
    assert set(row["report"]) == {"status", "at"}
    assert "월드컵로" not in str(row) and "1948" not in str(row)
