"""응급 API: 응급 119 보내기, 신고 진행 상황, 취소(본인 · 보호자 대신), 보호자의 119 신고 기록.

주소 /api/events/sos/와 종류 이름 sos는 그대로 두고, 화면 · 알림 문구에서는 "SOS"를 쓰지 않는다.
"""

from django.db import transaction
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_POST

from apps.accounts.models import Guardianship
from apps.accounts.views import _json, _message
from apps.alerts.models import Alert

from . import emergency
from .models import EmergencySms, Event, EventLog
from .services import Conflict, call_119, cancel as cancel_event, send_sos

NOT_FOUND = "신고 기록을 찾을 수 없어요."


def log_text(log):
    if log.kind == EventLog.Kind.REPORTED_119:
        return f"보호자 {log.name}님이 119에 신고했어요"
    if log.kind == EventLog.Kind.CANCELED:
        if log.by_user:
            return f'{log.name}님이 "신고 취소"를 눌러 취소했어요'
        return f"{log.name}님이 통화 후 대신 신고를 취소했어요"
    if log.kind == EventLog.Kind.DONE:
        return f"{log.name}님이 상황을 확인했어요"
    return f"{log.name}님이 확인했어요"


def log_data(log):
    data = {"kind": log.kind, "text": log_text(log), "at": log.at.isoformat(), "by": None}
    if log.kind == EventLog.Kind.CANCELED:
        data["by"] = "user" if log.by_user else "guardian"
        data["name"] = log.name
    return data


def _access(request, event_id, lock=False):
    """신고한 사용자 본인이나 승인된 보호자 → (이벤트, 내 연결 또는 None, 실패 응답)."""
    if not request.user.is_authenticated:
        return None, None, _message("로그인이 필요합니다.", 401)
    events = Event.objects.select_related("member")
    if lock:
        events = events.select_for_update(of=("self",))
    event = events.filter(pk=event_id).first()
    if event is None:
        return None, None, _message(NOT_FOUND, 404)
    if event.member_id == request.user.pk:
        return event, None, None
    link = Guardianship.objects.filter(senior_id=event.member_id, guardian=request.user, approved=True).first()
    if link is None:
        return None, None, _message(NOT_FOUND, 404)
    return event, link, None


@never_cache
@require_POST
def sos(request):
    """응급 119 보내기 → {event_id, guardian_count}. 연결된 보호자가 없어도 기록과 119 문자는 남긴다."""
    if not request.user.is_authenticated:
        return _message("로그인이 필요합니다.", 401)
    if not request.user.is_senior:
        return _message("사용자만 응급 119를 보낼 수 있어요.", 403)
    with transaction.atomic():
        event, count = send_sos(request.user)
    response = _json({"event_id": event.event_id, "guardian_count": count})
    response.status_code = 201
    return response


@never_cache
@require_GET
def detail(request, event_id):
    """신고 진행 상황. 취소 · 처리 완료 뒤에도 본다. 119에 보낸 주소는 주보호자에게만."""
    event, link, failure = _access(request, event_id)
    if failure:
        return failure
    alerts = (
        event.alerts.filter(alert_type__in=[Alert.Type.EMERGENCY, Alert.Type.SOS])
        .select_related("member")
        .order_by("alert_id")
    )
    levels = dict(
        Guardianship.objects.filter(senior_id=event.member_id, approved=True).values_list("guardian_id", "level")
    )
    guardians = [
        {
            "name": alert.member.display_name,
            "level": levels.get(alert.member_id),
            "confirmed_at": alert.confirmed_at.isoformat() if alert.confirmed_at else None,
        }
        for alert in alerts
    ]
    report = emergency.report_status(event)
    if report and not (link and link.level == Guardianship.Level.PRIMARY):
        report["address"] = None
    sent = bool(report and report["status"] == EmergencySms.Status.SENT)
    canceled = None
    if event.canceled_at:
        # 이 기능 전에 사용자가 취소한 기록은 처리 기록이 없다
        log = event.logs.filter(kind=EventLog.Kind.CANCELED).first()
        canceled = {
            "by": "user" if log is None or log.by_user else "guardian",
            "name": log.name if log else event.member.display_name,
            "at": event.canceled_at.isoformat(),
            "is_me": event.canceled_by_id == request.user.pk,
        }
    return _json(
        {
            "guardians": guardians,
            "reported_119": sent or event.logs.filter(kind=EventLog.Kind.REPORTED_119).exists(),
            "report": report,
            "canceled": canceled,
        }
    )


@never_cache
@require_POST
def cancel(request, event_id):
    """취소 → {guardian_count}. 사용자는 자기가 누른 응급 119만, 보호자는 자동 신고까지. 이미 처리됐으면 409."""
    with transaction.atomic():
        event, link, failure = _access(request, event_id, lock=True)
        if failure:
            return failure
        if link is None and event.event_type != Event.Type.SOS:
            return _message("덕이가 한 신고는 보호자가 취소할 수 있어요.", 403)
        try:
            count = cancel_event(event, request.user)
        except Conflict as exc:
            return _message(str(exc), 409)
    return _json({"guardian_count": count})


@never_cache
@require_POST
def call(request, event_id):
    """보호자가 119 신고를 눌렀다는 기록만 남긴다."""
    with transaction.atomic():
        event, link, failure = _access(request, event_id, lock=True)
        if failure:
            return failure
        if link is None:
            return _message("보호자만 남길 수 있어요.", 403)
        try:
            call_119(event, request.user)
        except Conflict as exc:
            return _message(str(exc), 409)
    return _message("119 신고를 남겼어요.")
