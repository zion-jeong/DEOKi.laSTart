"""웹 푸시 보내기. 앱을 닫아도 휴대폰에 알림이 뜬다.

- 알림을 만든 뒤(commit 뒤) 받는 회원의 기기마다 보낸다. VAPID 키가 없으면 보내지 않는다(목록에는 남는다).
- 알림 모두 끄기 · 밤(22시~7시)에 끄기를 켰으면 보내지 않는다. 단 위급 · 응급 119 · 덕이 자동 신고는 항상 보낸다.
- 위급 · 응급 119는 확인 · 취소 · 처리 완료 전까지 1분마다 다시 보낸다 (resend_due, 최대 1시간).
- 만료된 구독(404 · 410)은 지운다.
"""

import json
import logging
from datetime import time, timedelta

from django.conf import settings
from django.db import transaction
from django.db.models import Exists, OuterRef, Q
from django.utils import timezone
from pywebpush import WebPushException, webpush

from apps.accounts.models import AlertSetting
from apps.events.models import EventLog

from .models import Alert, PushSubscription

logger = logging.getLogger(__name__)

ALWAYS = frozenset({Alert.Type.EMERGENCY, Alert.Type.SOS, Alert.Type.AUTO_REPORT})
RESEND_TYPES = frozenset({Alert.Type.EMERGENCY, Alert.Type.SOS})
RESEND_EVERY = timedelta(minutes=1)
RESEND_FOR = timedelta(hours=1)
NIGHT = (time(22), time(7))
PUSH_TTL = 60 * 60  # 휴대폰이 꺼져 있으면 1시간까지 기다렸다 보낸다


def push_later(alerts):
    """저장이 끝난 뒤 보낸다. 푸시가 실패해도 알림 저장은 되돌리지 않는다."""
    ids = [alert.pk for alert in alerts]
    if ids:
        transaction.on_commit(lambda: send(Alert.objects.filter(pk__in=ids)))


def send(alerts):
    for alert in alerts.select_related("member"):
        _push(alert)


def _muted(member):
    setting = AlertSetting.objects.filter(member=member).first()
    if setting is None:
        return False
    now = timezone.localtime().time()
    return setting.all_off or (setting.night_off and (now >= NIGHT[0] or now < NIGHT[1]))


def open_url(alert):
    """알림을 누르면 열 앱 주소"""
    if alert.member.is_guardian:
        if alert.alert_type in RESEND_TYPES:
            return f"/g/emergency/{alert.alert_id}"
        return "/g/alerts"
    if alert.alert_type == Alert.Type.SOS_CANCELED and alert.event_id:
        return f"/sos?event={alert.event_id}"
    if alert.alert_type == Alert.Type.AUTO_REPORT and alert.event_id:
        return f"/sos?event={alert.event_id}&auto=1"
    return "/alerts"


def _push(alert):
    if not (settings.VAPID_PRIVATE_KEY and settings.VAPID_SUBJECT):
        return
    if alert.alert_type not in ALWAYS and _muted(alert.member):
        return
    data = json.dumps(
        {
            "title": "덕이",
            "body": alert.message,
            "url": open_url(alert),
            "alert_id": alert.alert_id,
            "alert_type": alert.alert_type,
        },
        ensure_ascii=False,
    )
    for subscription in PushSubscription.objects.filter(member=alert.member):
        try:
            webpush(
                {"endpoint": subscription.endpoint, "keys": {"p256dh": subscription.p256dh, "auth": subscription.auth}},
                data=data,
                vapid_private_key=settings.VAPID_PRIVATE_KEY,
                vapid_claims={"sub": settings.VAPID_SUBJECT},
                ttl=PUSH_TTL,
                timeout=10,
            )
        except WebPushException as exc:
            status = getattr(exc.response, "status_code", None)
            if status in (404, 410):
                subscription.delete()
            else:
                logger.warning("웹 푸시 실패 (%s): %s", status, exc)
    alert.pushed_at = timezone.now()
    alert.save(update_fields=["pushed_at"])


def resend_due():
    """확인 안 된 위급 · 응급 119를 1분마다 다시 보낸다. 취소 · 처리 완료된 일은 멈춘다. 보낸 수를 돌려준다."""
    now = timezone.now()
    settled = EventLog.objects.filter(event=OuterRef("event"), kind__in=[EventLog.Kind.CANCELED, EventLog.Kind.DONE])
    due = (
        Alert.objects.filter(
            alert_type__in=RESEND_TYPES, confirmed_at__isnull=True, sent_at__gte=now - RESEND_FOR,
            pushed_at__lte=now - RESEND_EVERY + timedelta(seconds=5),
        )
        .filter(Q(event__isnull=True) | Q(event__canceled_at__isnull=True))
        .exclude(Exists(settled))
    )
    count = due.count()
    send(due)
    return count
