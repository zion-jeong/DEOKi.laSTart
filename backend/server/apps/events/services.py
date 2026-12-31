"""이상징후 이벤트와 응급 처리.

- 덕이가 응급으로 판단(낙상 · 오래 안 움직임): 사용자에게 묻지 않고 바로
  이벤트 저장 → 보호자 모두에게 위급(emergency) · 사용자에게 auto_report → 119 문자. 같은 사건이 두 번 와도 한 번만.
- 응급 119(sos): 사용자가 누르면 저장 → 보호자 알림 → 119 문자.
- 취소: 사용자(본인이 누른 응급 119만)나 승인된 보호자(자동 신고 포함). 누가 처리 완료했거나 이미 취소했으면 409.
  취소한 사람을 뺀 모두에게 sos_canceled, 119 문자가 나갔으면 취소 문자.
- 처리 완료: 보호자가 "상황 확인했어요"(위급 · 응급 119 알림 확인)를 누르면. 다시 보내기도 멈춘다.
- 119 문자는 저장이 끝난(commit) 뒤 emergency.py가 보낸다. 문자 실패는 저장 · 보호자 알림을 되돌리지 않는다.
"""

from django.db import transaction
from django.utils import timezone

from apps.accounts.models import Guardianship, User
from apps.alerts.models import Alert
from apps.alerts.push import push_later
from apps.alerts.services import notify_guardians

from . import emergency
from .models import Event, EventLog

STATE = {Event.Type.FALL: "넘어짐", Event.Type.INACTIVITY: "오래 움직임 없음"}


class Conflict(Exception):
    """이미 처리 완료 · 취소된 일. 409로 돌려준다."""


def record_event(member, event_type, *, occurred_at=None, location=None, result=None, summary=None):
    event = Event.objects.create(
        member=member,
        event_type=event_type,
        occurred_at=occurred_at or timezone.now(),
        location=location,
        result=result,
        summary=summary,
    )
    if emergency.needs_report(event):
        transaction.on_commit(lambda: emergency.send_report(event))
    return event


def report_robot_emergency(member, event_type, occurred_at, *, location=None, summary=None):
    """덕이(AI BOX)가 응급으로 판단한 일. 게이트웨이가 부른다. (이벤트, 새로 만들었는지)"""
    with transaction.atomic():
        User.objects.select_for_update().filter(pk=member.pk).first()  # 같은 사건이 동시에 와도 한 번만
        same = Event.objects.filter(member=member, event_type=event_type, occurred_at=occurred_at).first()
        if same:
            return same, False
        event = record_event(member, event_type, occurred_at=occurred_at, location=location, summary=summary)
        state = STATE[event_type]
        notify_guardians(
            member, Alert.Type.EMERGENCY, f"{member.display_name}님 {state}을 감지해 119에 신고했어요", event=event
        )
        notice = Alert.objects.create(
            member=member, event=event, alert_type=Alert.Type.AUTO_REPORT,
            message=f"{state}을 감지해 119에 신고했어요", sent_at=timezone.now(),
        )
        push_later([notice])
    return event, True


def send_sos(member):
    """응급 119 저장 + 보호자 알림. (이벤트, 알림 받은 보호자 수)"""
    event = record_event(member, Event.Type.SOS)
    count = notify_guardians(member, Alert.Type.SOS, f"{member.display_name}님이 응급 119를 눌렀어요", event=event)
    return event, count


def is_settled(event):
    """취소됐거나 처리 완료된 일"""
    return bool(event.canceled_at) or event.logs.filter(kind=EventLog.Kind.DONE).exists()


def cancel(event, who):
    """event는 select_for_update로 잠근 것. 알림 받은 보호자 수(취소한 보호자 제외)를 돌려준다."""
    if is_settled(event):
        raise Conflict("이미 처리됐거나 취소된 신고예요.")
    senior = event.member
    by_user = who.pk == senior.pk
    now = timezone.now()
    event.canceled_at, event.canceled_by = now, who
    event.save(update_fields=["canceled_at", "canceled_by"])
    text = (
        f'{senior.display_name}님이 "신고 취소"를 눌러 취소했어요'
        if by_user
        else f"{who.display_name}님이 통화 후 대신 신고를 취소했어요"
    )
    EventLog.objects.create(event=event, kind=EventLog.Kind.CANCELED, member=who, name=who.display_name, by_user=by_user)
    transaction.on_commit(lambda: emergency.send_cancel(event))
    guardian_ids = list(
        Guardianship.objects.filter(senior=senior, approved=True)
        .exclude(guardian=who)
        .values_list("guardian_id", flat=True)
    )
    receivers = guardian_ids + ([] if by_user else [senior.pk])
    notices = Alert.objects.bulk_create(
        Alert(member_id=member_id, event=event, alert_type=Alert.Type.SOS_CANCELED, message=text, sent_at=now)
        for member_id in receivers
    )
    push_later(notices)
    return len(guardian_ids)


def mark_done(alert, who):
    """보호자가 위급 · 응급 119 알림을 확인하면 그 일은 처리 완료. 취소된 일은 확인만 남긴다."""
    if alert.event_id is None or alert.alert_type not in (Alert.Type.EMERGENCY, Alert.Type.SOS):
        return
    event = Event.objects.select_for_update().get(pk=alert.event_id)
    if not is_settled(event):
        EventLog.objects.create(event=event, kind=EventLog.Kind.DONE, member=who, name=who.display_name)


def call_119(event, who):
    """보호자가 119 신고를 눌렀다는 기록만 남긴다. 사람마다 한 번."""
    if event.canceled_at:
        raise Conflict("이미 취소된 신고예요.")
    EventLog.objects.get_or_create(
        event=event, kind=EventLog.Kind.REPORTED_119, member=who, defaults={"name": who.display_name}
    )
