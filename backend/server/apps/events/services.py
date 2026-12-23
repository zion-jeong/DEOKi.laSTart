"""이상징후 이벤트 저장과 SOS.

- 낙상 · 오래 안 움직임: 로봇(AI BOX) 연결 단계에서 record_event()로 저장한다. 어떤 경우에 알릴지는 그때 정한다.
- SOS: 사용자가 앱에서 보내면 저장하고 승인된 보호자 모두에게 알린다. 취소하면 취소 알림을 보낸다.
"""

from django.utils import timezone

from apps.alerts.models import Alert
from apps.alerts.services import notify_guardians

from .models import Event


def record_event(member, event_type, *, occurred_at=None, location=None, result=None, summary=None):
    return Event.objects.create(
        member=member,
        event_type=event_type,
        occurred_at=occurred_at or timezone.now(),
        location=location,
        result=result,
        summary=summary,
    )


def send_sos(member):
    """SOS 저장 + 보호자 알림. (이벤트, 알림 받은 보호자 수)"""
    event = record_event(member, Event.Type.SOS)
    count = notify_guardians(member, Alert.Type.SOS, f"{member.display_name}님이 SOS를 눌렀어요", event=event)
    return event, count


def cancel_sos(event):
    """SOS 취소 시각 저장 + 보호자 알림. 알림 받은 보호자 수를 돌려준다."""
    event.canceled_at = timezone.now()
    event.save(update_fields=["canceled_at"])
    return notify_guardians(
        event.member, Alert.Type.SOS_CANCELED, f"{event.member.display_name}님이 SOS를 취소했어요", event=event
    )
