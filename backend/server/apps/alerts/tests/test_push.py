"""웹 푸시: 구독, 보내기, 끄기 설정, 1분마다 다시 보내기, 만료 구독 지우기, 센서 교체 알림."""

import json
from datetime import date, datetime, timedelta

import pytest
from django.core.management import call_command
from django.test import Client
from django.urls import reverse
from django.utils import timezone

from apps.accounts.models import AlertSetting, Guardianship
from apps.alerts import push
from apps.alerts.models import Alert, PushSubscription
from apps.events.models import EventLog
from apps.glucose import reminders
from apps.glucose.models import CgmSensor

pytestmark = pytest.mark.django_db
SUBS = reverse("push-subscriptions")
ENDPOINT = "https://push.example.com/abc"


def logged_in(user):
    client = Client()
    client.force_login(user)
    return client


@pytest.fixture
def senior(django_user_model):
    return django_user_model.objects.create_user("senior", password="x", role="senior", name="김영희")


@pytest.fixture
def guardian(senior, django_user_model):
    user = django_user_model.objects.create_user("guard", password="x", role="guardian", name="최유민")
    Guardianship.objects.create(senior=senior, guardian=user, level="primary", approved=True, linked_at=timezone.now())
    return user


@pytest.fixture
def pushes(settings, monkeypatch):
    settings.VAPID_PUBLIC_KEY, settings.VAPID_PRIVATE_KEY, settings.VAPID_SUBJECT = "pub", "priv", "mailto:a@example.com"
    sent = []
    monkeypatch.setattr(push, "webpush", lambda info, data, **kwargs: sent.append((info["endpoint"], json.loads(data))))
    return sent


def subscribe(client, endpoint=ENDPOINT):
    return client.post(SUBS, {"endpoint": endpoint, "keys": {"p256dh": "p", "auth": "a"}}, content_type="application/json")


def test_key_and_subscribe(senior, settings):
    settings.VAPID_PUBLIC_KEY = "pub"
    assert Client().get(reverse("push-key")).json() == {"public_key": "pub"}
    client = logged_in(senior)
    assert subscribe(client).status_code == 201
    assert subscribe(client).status_code == 201
    assert PushSubscription.objects.get().member == senior
    response = client.delete(SUBS, {"endpoint": ENDPOINT}, content_type="application/json")
    assert response.status_code == 200 and not PushSubscription.objects.exists()


@pytest.mark.parametrize(
    "body", [{}, {"endpoint": "http://x"}, {"endpoint": ENDPOINT}, {"endpoint": ENDPOINT, "keys": {"p256dh": "p"}}]
)
def test_wrong_subscription(senior, body):
    assert logged_in(senior).post(SUBS, body, content_type="application/json").status_code == 400
    assert Client().post(SUBS, body, content_type="application/json").status_code == 401


def test_sos_is_pushed_to_guardian(senior, guardian, pushes, django_capture_on_commit_callbacks):
    subscribe(logged_in(guardian))
    with django_capture_on_commit_callbacks(execute=True):
        logged_in(senior).post(reverse("events:sos"))
    alert = Alert.objects.get(member=guardian)
    assert pushes == [
        (ENDPOINT, {"title": "덕이", "body": "김영희님이 응급 119를 눌렀어요", "url": f"/g/emergency/{alert.pk}",
                    "alert_id": alert.pk, "alert_type": "sos"})
    ]
    assert alert.pushed_at


def test_all_off_still_sends_emergency(senior, guardian, pushes):
    subscribe(logged_in(guardian))
    AlertSetting.objects.create(member=guardian, all_off=True)
    now = timezone.now()
    quiet = Alert.objects.create(member=guardian, alert_type="glucose", message="돌아왔어요", sent_at=now)
    urgent = Alert.objects.create(member=guardian, alert_type="emergency", message="위급", sent_at=now)
    push.send(Alert.objects.filter(pk__in=[quiet.pk, urgent.pk]))
    assert [body["alert_type"] for _, body in pushes] == ["emergency"]


def test_night_off(senior, guardian, pushes, monkeypatch):
    subscribe(logged_in(guardian))
    AlertSetting.objects.create(member=guardian, night_off=True)
    alert = Alert.objects.create(member=guardian, alert_type="glucose", message="x", sent_at=timezone.now())
    night = timezone.make_aware(datetime(2026, 12, 31, 23, 0))
    monkeypatch.setattr(push.timezone, "localtime", lambda *a: night)
    push.send(Alert.objects.filter(pk=alert.pk))
    assert pushes == []


def test_expired_subscription_is_removed(senior, pushes, monkeypatch):
    subscribe(logged_in(senior))

    class Gone:
        status_code = 410

    def fail(*args, **kwargs):
        raise push.WebPushException("gone", response=Gone())

    monkeypatch.setattr(push, "webpush", fail)
    alert = Alert.objects.create(member=senior, alert_type="link_request", message="x", sent_at=timezone.now())
    push.send(Alert.objects.filter(pk=alert.pk))
    assert not PushSubscription.objects.exists()


def test_resend_every_minute_until_done(senior, guardian, pushes, django_capture_on_commit_callbacks):
    subscribe(logged_in(guardian))
    with django_capture_on_commit_callbacks(execute=True):
        logged_in(senior).post(reverse("events:sos"))
    alert = Alert.objects.get(member=guardian)
    assert push.resend_due() == 0  # 방금 보냄
    Alert.objects.filter(pk=alert.pk).update(pushed_at=timezone.now() - timedelta(minutes=1))
    call_command("run_jobs", "--once")
    assert len(pushes) == 2
    # 다른 보호자가 처리 완료하면 멈춘다
    EventLog.objects.create(event=alert.event, kind="done", name="x")
    Alert.objects.filter(pk=alert.pk).update(pushed_at=timezone.now() - timedelta(minutes=1))
    assert push.resend_due() == 0


def test_resend_stops_after_cancel_or_confirm(senior, guardian, pushes, django_capture_on_commit_callbacks):
    subscribe(logged_in(guardian))
    with django_capture_on_commit_callbacks(execute=True):
        event_id = logged_in(senior).post(reverse("events:sos")).json()["event_id"]
    Alert.objects.update(pushed_at=timezone.now() - timedelta(minutes=2))
    logged_in(senior).post(reverse("events:cancel", args=[event_id]))
    assert push.resend_due() == 0


# 센서 교체 알림


def at(day, hour):
    return timezone.make_aware(datetime.combine(day, datetime.min.time()).replace(hour=hour))


def test_sensor_reminders_once(senior, guardian, monkeypatch):
    sensor = CgmSensor.objects.create(member=senior, serial_no="S", connected_on=date(2026, 12, 1), wear_days=15)
    replace_day = date(2026, 12, 16)
    for when, expected in (
        (at(replace_day - timedelta(days=2), 8), 0),  # 9시 전
        (at(replace_day - timedelta(days=2), 9), 1),
        (at(replace_day - timedelta(days=2), 10), 0),  # 이미 보냄
        (at(replace_day, 19), 0),
        (at(replace_day, 20), 1),
        (at(replace_day, 21), 0),
    ):
        monkeypatch.setattr(reminders.timezone, "localtime", lambda *a, when=when: when)
        assert reminders.send_due() == expected, when
    rows = sorted(Alert.objects.filter(alert_type="device").values_list("member__username", flat=True))
    assert rows == ["guard", "guard", "senior"]
    # 붙인 날을 바꾸면(교체) 새 날짜 기준
    sensor.connected_on = date(2026, 12, 16)
    sensor.save()
    monkeypatch.setattr(reminders.timezone, "localtime", lambda *a: at(date(2026, 12, 29), 9))
    assert reminders.send_due() == 1
