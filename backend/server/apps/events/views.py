"""SOS API. 사용자가 앱에서 보내고 취소하고, 진행 상황(보호자 확인·119 문자)을 본다."""

from django.db import transaction
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_POST

from apps.accounts.views import _json, _message

from .models import EmergencySms, Event
from .services import cancel_sos, send_sos


def _senior_only(request):
    if not request.user.is_authenticated:
        return _message("로그인이 필요합니다.", 401)
    if not request.user.is_senior:
        return _message("사용자만 SOS를 보낼 수 있어요.", 403)
    return None


@never_cache
@require_POST
def sos(request):
    """SOS 보내기 → {event_id, guardian_count}. 연결된 보호자가 없어도 기록은 남긴다."""
    if denied := _senior_only(request):
        return denied
    with transaction.atomic():
        event, count = send_sos(request.user)
    response = _json({"event_id": event.event_id, "guardian_count": count})
    response.status_code = 201
    return response


@never_cache
@require_GET
def detail(request, event_id):
    """내가 보낸 응급 신고 진행 상황 → {guardians: [{name, confirmed_at}], reported_119}."""
    if not request.user.is_authenticated:
        return _message("로그인이 필요합니다.", 401)
    event = Event.objects.filter(pk=event_id, member=request.user).first()
    if event is None:
        return _message("기록을 찾을 수 없어요.", 404)
    alerts = event.alerts.exclude(alert_type="sos_canceled").select_related("member").order_by("alert_id")
    guardians = [
        {"name": alert.member.display_name, "confirmed_at": alert.confirmed_at.isoformat() if alert.confirmed_at else None}
        for alert in alerts
    ]
    reported = event.emergency_sms.filter(
        sms_kind=EmergencySms.Kind.REPORT, status=EmergencySms.Status.SENT
    ).exists()
    return _json({"guardians": guardians, "reported_119": reported})


@never_cache
@require_POST
def cancel(request, event_id):
    """보낸 SOS 취소 → {guardian_count}."""
    if denied := _senior_only(request):
        return denied
    with transaction.atomic():
        event = (
            Event.objects.select_for_update()
            .filter(pk=event_id, member=request.user, event_type=Event.Type.SOS)
            .first()
        )
        if event is None:
            return _message("SOS 기록을 찾을 수 없어요.", 404)
        if event.canceled_at:
            return _message("이미 취소한 SOS예요.", 400)
        count = cancel_sos(event)
    return _json({"guardian_count": count})
