"""내 알림 목록과 확인, 내 기기 알림 설정."""

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_http_methods, require_POST

from apps.accounts.models import AlertSetting, Guardianship
from apps.accounts.profile import phone_text
from apps.events import emergency
from apps.events.models import Event
from apps.events.services import STATE, mark_done
from apps.events.views import log_data
from apps.glucose.models import GlucoseReading
from apps.accounts.views import _body, _json, _message

from .models import Alert, PushSubscription

LIST_LIMIT = 100


def _login_required(request):
    if not request.user.is_authenticated:
        return _message("로그인이 필요합니다.", 401)
    return None


def _alert_data(alert, links=None):
    """links: 보는 보호자의 {사용자 회원번호: 연결}. 사용자 본인 알림이면 senior는 null."""
    event, reading = alert.event, alert.reading
    data = {
        "alert_id": alert.alert_id,
        "alert_type": alert.alert_type,
        "message": alert.message,
        "sent_at": alert.sent_at.isoformat(),
        "confirmed_at": alert.confirmed_at.isoformat() if alert.confirmed_at else None,
        "event_id": alert.event_id,
        "reading_id": alert.reading_id,
        "senior": None,
        "place": event.location if event else None,
        "state": _state(event),
        "glucose": reading.value_mg_dl if reading else None,
        "source": _source(event, reading),
        "logs": [log_data(log) for log in event.logs.all()] if event else [],
        "report": None,
    }
    if event:
        report = emergency.report_status(event)
        data["report"] = report and {"status": report["status"], "at": report["at"]}
    senior_id = event.member_id if event else reading.member_id if reading else None
    link = (links or {}).get(senior_id)
    if link:
        # 일반 보호자에게도 주는 값: 이름 · 관계 · 전화 (생년월일 · 주소는 넣지 않는다)
        data["senior"] = {
            "link_id": link.link_id,
            "name": link.senior.display_name,
            "relation": link.relation,
            "phone": phone_text(link.senior.phone),
        }
    return data


def _state(event):
    if event is None or event.event_type == Event.Type.SOS:
        return None
    return event.summary or f"{STATE[event.event_type]} 감지"


def _source(event, reading):
    if event and event.event_type != Event.Type.SOS:
        return "덕이 카메라"
    if reading and reading.reading_source == GlucoseReading.Source.CGM:
        return "연속혈당측정기"
    return None


def _links(user):
    if not user.is_guardian:
        return {}
    rows = Guardianship.objects.filter(guardian=user, approved=True).select_related("senior")
    return {link.senior_id: link for link in rows}


@never_cache
@require_GET
def alerts(request):
    """최근 알림 100건(최신순)과 안 읽은 개수."""
    if denied := _login_required(request):
        return denied
    mine = Alert.objects.filter(member=request.user)
    rows = (
        mine.select_related("event", "reading")
        .prefetch_related("event__logs", "event__emergency_sms")
        .order_by("-sent_at", "-alert_id")[:LIST_LIMIT]
    )
    links = _links(request.user)
    return _json(
        {
            "alerts": [_alert_data(alert, links) for alert in rows],
            "unread_count": mine.filter(confirmed_at__isnull=True).count(),
        }
    )


@never_cache
@require_POST
def confirm(request, alert_id):
    """알림 확인. 보호자가 위급 · 응급 119 알림을 확인하면 그 일은 처리 완료(다른 보호자 logs에 done).

    사용자 본인의 확인(auto_report 등)은 읽음만 남긴다. 이미 확인했으면 그대로 둔다.
    """
    if denied := _login_required(request):
        return denied
    with transaction.atomic():
        alert = Alert.objects.select_for_update().filter(pk=alert_id, member=request.user).first()
        if alert is None:
            return _message("알림을 찾을 수 없어요.", 404)
        if alert.confirmed_at is None:
            alert.confirmed_at = timezone.now()
            alert.save(update_fields=["confirmed_at"])
            if request.user.is_guardian:
                mark_done(alert, request.user)
    return _json({"alert": _alert_data(alert, _links(request.user))})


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


@never_cache
@require_GET
def push_key(request):
    """앱이 구독할 때 쓰는 VAPID 공개키 → {public_key}. 키가 없으면 null (앱은 구독하지 않는다)."""
    return _json({"public_key": settings.VAPID_PUBLIC_KEY or None})


@never_cache
@require_http_methods(["POST", "DELETE"])
def push_subscriptions(request):
    """POST: 이 기기 구독 저장 {endpoint, keys: {p256dh, auth}} (브라우저 PushSubscription.toJSON() 그대로).
    DELETE: 구독 끊기 {endpoint}. 로그아웃 전에 부른다.
    """
    if denied := _login_required(request):
        return denied
    payload = _body(request) or {}
    endpoint = payload.get("endpoint")
    if not isinstance(endpoint, str) or not endpoint.startswith("https://") or len(endpoint) > 500:
        return _message("구독 정보를 다시 확인해 주세요.", 400)
    if request.method == "DELETE":
        PushSubscription.objects.filter(endpoint=endpoint, member=request.user).delete()
        return _message("알림 구독을 끊었어요.")
    keys = payload.get("keys")
    if not isinstance(keys, dict) or not all(isinstance(keys.get(k), str) and 0 < len(keys[k]) <= 200 for k in ("p256dh", "auth")):
        return _message("구독 정보를 다시 확인해 주세요.", 400)
    # 같은 기기에서 다른 계정으로 로그인하면 그 계정으로 옮긴다
    PushSubscription.objects.update_or_create(
        endpoint=endpoint, defaults={"member": request.user, "p256dh": keys["p256dh"], "auth": keys["auth"]}
    )
    response = _message("알림을 받을게요.")
    response.status_code = 201
    return response
