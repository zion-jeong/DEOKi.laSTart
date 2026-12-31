"""내 알림 목록과 확인. 휴대폰 푸시는 6-2."""

from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_http_methods, require_POST

from apps.accounts.models import AlertSetting
from apps.accounts.views import _body, _json, _message

from .models import Alert

LIST_LIMIT = 100


def _login_required(request):
    if not request.user.is_authenticated:
        return _message("로그인이 필요합니다.", 401)
    return None


def _alert_data(alert):
    return {
        "alert_id": alert.alert_id,
        "alert_type": alert.alert_type,
        "message": alert.message,
        "sent_at": alert.sent_at.isoformat(),
        "confirmed_at": alert.confirmed_at.isoformat() if alert.confirmed_at else None,
        "event_id": alert.event_id,
        "reading_id": alert.reading_id,
    }


@never_cache
@require_GET
def alerts(request):
    """최근 알림 100건(최신순)과 안 읽은 개수."""
    if denied := _login_required(request):
        return denied
    mine = Alert.objects.filter(member=request.user)
    rows = mine.order_by("-sent_at", "-alert_id")[:LIST_LIMIT]
    return _json(
        {
            "alerts": [_alert_data(alert) for alert in rows],
            "unread_count": mine.filter(confirmed_at__isnull=True).count(),
        }
    )


@never_cache
@require_POST
def confirm(request, alert_id):
    """알림 확인. 이미 확인했으면 그대로 둔다."""
    if denied := _login_required(request):
        return denied
    alert = Alert.objects.filter(pk=alert_id, member=request.user).first()
    if alert is None:
        return _message("알림을 찾을 수 없어요.", 404)
    if alert.confirmed_at is None:
        alert.confirmed_at = timezone.now()
        alert.save(update_fields=["confirmed_at"])
    return _json({"alert": _alert_data(alert)})


@never_cache
@require_http_methods(["GET", "PATCH"])
def my_settings(request):
    """GET · PATCH /api/settings/alerts/ → {all_off, night_off}. 켜도 위급 · 응급 119는 울린다."""
    if denied := _login_required(request):
        return denied
    setting, _ = AlertSetting.objects.get_or_create(member=request.user)
    if request.method == "PATCH":
        payload = _body(request)
        fields = ("all_off", "night_off")
        if not payload or any(key not in fields or type(value) is not bool for key, value in payload.items()):
            return _message("알림 설정 값을 다시 확인해 주세요.", 400)
        for key, value in payload.items():
            setattr(setting, key, value)
        setting.save(update_fields=list(payload))
    return _json({"all_off": setting.all_off, "night_off": setting.night_off})
