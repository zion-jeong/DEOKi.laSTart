"""119 문자 (시연 중에는 SMS_EMERGENCY_TO 휴대폰으로). 실제 발송은 가짜 클라이언트로 바꿔 확인한다."""

from datetime import date

import pytest
from django.test import Client
from django.urls import reverse

from apps.accounts.models import Guardianship
from apps.events import emergency
from apps.events.models import EmergencySms, Event
from apps.events.services import record_event
from integrations.sms.solapi import SmsError

pytestmark = pytest.mark.django_db
SOS = reverse("events:sos")


def logged_in(user):
    client = Client()
    client.force_login(user)
    return client


@pytest.fixture
def senior(django_user_model):
    return django_user_model.objects.create_user(
        "senior", password="x", role="senior", name="김장목", gender="male", birth_date=date(1947, 1, 1),
        address="전남 무안군 삼향읍 1", address_detail="101동 101호",
    )


@pytest.fixture
def primary(senior, django_user_model):
    guardian = django_user_model.objects.create_user("g1", password="x", role="guardian", name="최유민", phone="01055556666")
    Guardianship.objects.create(senior=senior, guardian=guardian, relation="딸", level="primary", approved=True)
    return guardian


@pytest.fixture
def sms_settings(settings):
    settings.SOLAPI_API_KEY, settings.SOLAPI_API_SECRET = "key", "secret"
    settings.SMS_FROM, settings.SMS_EMERGENCY_TO = "01011112222", "01011112222"
    return settings


@pytest.fixture
def sent(monkeypatch):
    """솔라피 대신 보낸 문자를 모은다."""
    messages = []

    class FakeClient:
        def __init__(self, api_key, api_secret):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *exc_info):
            pass

        def send(self, sender, to, text):
            messages.append({"from": sender, "to": to, "text": text})
            return f"G{len(messages)}"

    monkeypatch.setattr(emergency, "SolapiClient", FakeClient)
    return messages


def send_sos(user, django_capture_on_commit_callbacks):
    with django_capture_on_commit_callbacks(execute=True):
        response = logged_in(user).post(SOS)
    assert response.status_code == 201
    return Event.objects.get(pk=response.json()["event_id"])


def test_sos_sends_one_report_with_details(senior, primary, sms_settings, sent, django_capture_on_commit_callbacks):
    event = send_sos(senior, django_capture_on_commit_callbacks)
    assert len(sent) == 1
    assert (sent[0]["from"], sent[0]["to"]) == ("01011112222", "01011112222")
    text = sent[0]["text"]
    assert text.startswith("[덕이 응급신고·시연] 김장목(만 ")
    for part in ("남", "SOS", "전남 무안군 삼향읍 1 101동 101호", "최유민(딸) 010-5555-6666"):
        assert part in text
    record = EmergencySms.objects.get(event=event)
    assert (record.sms_kind, record.status, record.detail) == ("report", "sent", "G1")


def test_missing_settings_records_skip_without_sending(senior, sent, django_capture_on_commit_callbacks):
    event = send_sos(senior, django_capture_on_commit_callbacks)
    assert sent == []
    assert EmergencySms.objects.get(event=event).status == "skipped"


@pytest.mark.parametrize("target", ["119", "112", "0612345678", "1588-1234"])
def test_never_sends_to_non_mobile_numbers(target, senior, sms_settings, sent, django_capture_on_commit_callbacks):
    sms_settings.SMS_EMERGENCY_TO = target
    event = send_sos(senior, django_capture_on_commit_callbacks)
    assert sent == []
    assert EmergencySms.objects.get(event=event).status == "failed"


def test_send_failure_is_recorded_and_sos_still_saved(senior, sms_settings, monkeypatch, django_capture_on_commit_callbacks):
    class BrokenClient:
        def __init__(self, *args):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *exc_info):
            pass

        def send(self, *args):
            raise SmsError("솔라피 발송 거절")

    monkeypatch.setattr(emergency, "SolapiClient", BrokenClient)
    event = send_sos(senior, django_capture_on_commit_callbacks)
    record = EmergencySms.objects.get(event=event)
    assert (record.status, record.detail) == ("failed", "솔라피 발송 거절")


def test_cancel_sends_cancel_only_after_report(senior, sms_settings, sent, django_capture_on_commit_callbacks):
    event = send_sos(senior, django_capture_on_commit_callbacks)
    with django_capture_on_commit_callbacks(execute=True):
        assert logged_in(senior).post(reverse("events:cancel", args=[event.event_id])).status_code == 200
    assert len(sent) == 2
    assert "취소" in sent[1]["text"]
    assert set(EmergencySms.objects.values_list("sms_kind", flat=True)) == {"report", "cancel"}


def test_cancel_without_sent_report_sends_nothing(senior, sent, django_capture_on_commit_callbacks):
    event = send_sos(senior, django_capture_on_commit_callbacks)  # 설정이 없어 신고 문자는 안 나감
    with django_capture_on_commit_callbacks(execute=True):
        logged_in(senior).post(reverse("events:cancel", args=[event.event_id]))
    assert sent == []
    assert not EmergencySms.objects.filter(sms_kind="cancel").exists()


@pytest.mark.parametrize(
    ("event_type", "result", "sends"),
    [
        ("fall", "need_help", True),
        ("fall", "no_response", True),
        ("inactivity", "no_response", True),
        ("fall", "normal", False),
        ("fall", None, False),
    ],
)
def test_robot_events_send_only_when_help_needed(
    event_type, result, sends, senior, sms_settings, sent, django_capture_on_commit_callbacks
):
    with django_capture_on_commit_callbacks(execute=True):
        record_event(senior, event_type, result=result)
    assert len(sent) == (1 if sends else 0)


def test_report_is_sent_once_per_event(senior, sms_settings, sent, django_capture_on_commit_callbacks):
    event = send_sos(senior, django_capture_on_commit_callbacks)
    emergency.send_report(event)
    assert len(sent) == 1


def test_progress_shows_guardians_and_119(senior, primary, sms_settings, sent, django_capture_on_commit_callbacks):
    event = send_sos(senior, django_capture_on_commit_callbacks)
    response = logged_in(senior).get(reverse("events:detail", args=[event.event_id]))
    assert response.status_code == 200
    assert response.json() == {"guardians": [{"name": "최유민", "confirmed_at": None}], "reported_119": True}


def test_progress_is_owner_only(senior, primary, django_capture_on_commit_callbacks):
    event = send_sos(senior, django_capture_on_commit_callbacks)
    url = reverse("events:detail", args=[event.event_id])
    assert Client().get(url).status_code == 401
    assert logged_in(primary).get(url).status_code == 404
    assert logged_in(senior).get(url).json()["reported_119"] is False
