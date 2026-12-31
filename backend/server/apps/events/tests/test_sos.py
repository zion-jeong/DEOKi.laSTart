import pytest
from django.test import Client
from django.urls import reverse

from apps.accounts.models import Guardianship
from apps.alerts.models import Alert
from apps.events.models import Event

pytestmark = pytest.mark.django_db
SOS = reverse("events:sos")


def logged_in(user):
    client = Client()
    client.force_login(user)
    return client


def cancel_url(event_id):
    return reverse("events:cancel", args=[event_id])


@pytest.fixture
def senior(django_user_model):
    return django_user_model.objects.create_user("senior", password="x", role="senior", name="김영희")


@pytest.fixture
def guardian(senior, django_user_model):
    guardian = django_user_model.objects.create_user("g1", password="x", role="guardian")
    Guardianship.objects.create(senior=senior, guardian=guardian, relation="딸", approved=True, level="primary")
    return guardian


def test_send_and_cancel_sos(senior, guardian):
    client = logged_in(senior)
    response = client.post(SOS)
    assert response.status_code == 201
    data = response.json()
    assert data["guardian_count"] == 1
    event = Event.objects.get(pk=data["event_id"])
    assert (event.member, event.event_type, event.canceled_at) == (senior, "sos", None)
    alert = Alert.objects.get(member=guardian)
    assert (alert.alert_type, alert.message, alert.event) == ("sos", "김영희님이 응급 119를 눌렀어요", event)

    response = client.post(cancel_url(event.event_id))
    assert response.status_code == 200
    event.refresh_from_db()
    assert event.canceled_at
    canceled = Alert.objects.filter(member=guardian, alert_type="sos_canceled").get()
    assert canceled.message == '김영희님이 "신고 취소"를 눌러 취소했어요'
    # 두 번 취소할 수 없다
    assert client.post(cancel_url(event.event_id)).status_code == 409


def test_sos_without_guardian_is_still_saved(senior):
    response = logged_in(senior).post(SOS)
    assert response.json()["guardian_count"] == 0
    assert Event.objects.filter(event_type="sos").exists()
    assert not Alert.objects.exists()


def test_only_senior_sends_sos(client, guardian):
    assert client.post(SOS).status_code == 401
    assert logged_in(guardian).post(SOS).status_code == 403
    assert not Event.objects.exists()


def test_cannot_cancel_others_sos(senior, guardian, django_user_model):
    event_id = logged_in(senior).post(SOS).json()["event_id"]
    other = django_user_model.objects.create_user("senior2", password="x", role="senior")
    assert logged_in(other).post(cancel_url(event_id)).status_code == 404
    stranger = django_user_model.objects.create_user("g9", password="x", role="guardian")
    assert logged_in(stranger).post(cancel_url(event_id)).status_code == 404
    assert Event.objects.get().canceled_at is None


def test_record_robot_event_without_alert(senior, guardian):
    """낙상 · 오래 안 움직임은 저장만 한다. 언제 알릴지는 로봇 연결 단계에서 정한다."""
    from apps.events.services import record_event

    event = record_event(senior, "fall", location="거실", result="need_help", summary="거실에서 넘어짐 감지")
    assert (event.event_type, event.location, event.result) == ("fall", "거실", "need_help")
    assert not Alert.objects.exists()
