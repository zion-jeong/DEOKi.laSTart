import json
import logging
import secrets
from datetime import date, timedelta

from django.contrib.auth.decorators import login_required
from django.http import JsonResponse
from django.shortcuts import redirect
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_http_methods

from integrations.cgm.dexcom_sandbox.client import DexcomAuthError, DexcomError

from .models import CgmSensor, GlucoseReading
from .services import connect_dexcom, dexcom_client

logger = logging.getLogger(__name__)
STATE_KEY = "dexcom_oauth_state"
# CGM은 5분마다 1건이므로 기본은 하루치, 최대는 30일치다.
READINGS_DEFAULT_LIMIT = 288
READINGS_MAX_LIMIT = 288 * 30


def _message(detail, status=200):
    return JsonResponse({"detail": detail}, status=status, json_dumps_params={"ensure_ascii": False})


@require_GET
@login_required
def connect(request):
    """덱스콤 로그인 화면으로 보낸다."""
    state = secrets.token_urlsafe(32)
    request.session[STATE_KEY] = state
    with dexcom_client() as client:
        return redirect(client.authorize_url(state))


@require_GET
@login_required
def callback(request):
    """덱스콤이 돌려준 인증 코드를 토큰으로 바꿔 현재 사용자에 연결한다."""
    expected = request.session.pop(STATE_KEY, "")
    received = request.GET.get("state", "")
    if not expected or not secrets.compare_digest(expected.encode(), received.encode()):
        return _message("잘못된 연결 요청입니다. 처음부터 다시 시도해 주세요.", 400)
    if "error" in request.GET:
        return _message("덱스콤 연결이 취소되었거나 거절되었습니다.", 400)
    code = request.GET.get("code")
    if not code:
        return _message("인증 코드가 없습니다.", 400)

    try:
        with dexcom_client() as client:
            connect_dexcom(request.user, code, client)
    except DexcomAuthError as exc:
        return _message(str(exc), 400)
    except DexcomError as exc:
        logger.warning("덱스콤 연결 실패: %s", exc)
        return _message(str(exc), 502)
    return _message("덱스콤 샌드박스가 연결되었습니다.")


def _datetime_param(request, name):
    raw = request.GET.get(name)
    if raw is None:
        return None
    try:
        value = parse_datetime(raw)
    except ValueError:
        value = None
    # 시간대가 없으면 한국 시각인지 UTC인지 알 수 없어 거절한다.
    if value is None or timezone.is_naive(value):
        raise ValueError(f"{name}은(는) 시간대를 포함한 시각이어야 합니다. 예: 2026-12-16T00:00:00Z")
    return value


def _limit_param(request):
    try:
        limit = int(request.GET.get("limit", READINGS_DEFAULT_LIMIT))
    except ValueError:
        limit = 0
    if not 1 <= limit <= READINGS_MAX_LIMIT:
        raise ValueError(f"limit은 1~{READINGS_MAX_LIMIT} 사이의 정수여야 합니다.")
    return limit


@never_cache
@require_GET
def readings(request):
    """로그인한 본인의 혈당 기록을 최신순으로 돌려준다. 기간은 start 이상, end 미만."""
    # 화면이 아닌 앱이 부르는 주소라 로그인 페이지로 보내지 않고 401로 알린다.
    if not request.user.is_authenticated:
        return _message("로그인이 필요합니다.", 401)
    try:
        start = _datetime_param(request, "start")
        end = _datetime_param(request, "end")
        limit = _limit_param(request)
    except ValueError as exc:
        return _message(str(exc), 400)
    if start and end and start >= end:
        return _message("start는 end보다 앞서야 합니다.", 400)

    queryset = GlucoseReading.objects.filter(user=request.user)
    if start:
        queryset = queryset.filter(measured_at__gte=start)
    if end:
        queryset = queryset.filter(measured_at__lt=end)
    # 한 건 더 읽어 뒤에 남은 기록이 있는지 확인한다.
    rows = list(
        queryset.order_by("-measured_at", "-id").values(
            "measured_at", "value_mg_dl", "status", "trend", "trend_rate", "source"
        )[: limit + 1]
    )
    return JsonResponse({"readings": rows[:limit], "has_more": len(rows) > limit})


def _sensor_data(item):
    return {
        "name": item.name,
        "attached_on": item.attached_on.isoformat(),
        "wear_days": item.wear_days,
        "connected": item.connected,
    }


@never_cache
@require_http_methods(["GET", "PATCH"])
def sensor(request):
    """지금 쓰는 혈당측정기. 없으면 null. PATCH로 붙인 날을 바꾼다."""
    if not request.user.is_authenticated:
        return _message("로그인이 필요합니다.", 401)
    item = CgmSensor.objects.filter(user=request.user).first()
    if request.method == "GET":
        return JsonResponse(item and _sensor_data(item), safe=False, json_dumps_params={"ensure_ascii": False})

    if item is None:
        return _message("연결된 혈당측정기가 없어요.", 404)
    try:
        payload = json.loads(request.body)
        attached_on = date.fromisoformat(payload["attached_on"])
    except (ValueError, RecursionError, TypeError, KeyError):
        return _message("붙인 날을 다시 확인해 주세요.", 400)
    # 앱 화면과 같은 범위: (오늘 - 쓸 수 있는 기간) ~ 오늘
    today = timezone.localdate()
    if not today - timedelta(days=item.wear_days) <= attached_on <= today:
        return _message(f"붙인 날은 최근 {item.wear_days}일 안에서 골라 주세요.", 400)
    item.attached_on = attached_on
    item.save(update_fields=["attached_on"])
    return JsonResponse(_sensor_data(item), json_dumps_params={"ensure_ascii": False})
