import json
import logging
import secrets
from datetime import date, timedelta

from django.contrib.auth.decorators import login_required
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.shortcuts import redirect
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_http_methods

from apps.accounts.models import User
from integrations.cgm.dexcom_sandbox.client import DexcomAuthError, DexcomError

from apps.alerts.services import glucose_alerts

from .levels import level_for
from .models import CgmSensor, GlucoseReading
from .services import NoCgmConnection, NoSensorData, connect_dexcom, dexcom_client, register_sensor

logger = logging.getLogger(__name__)
STATE_KEY = "dexcom_oauth_state"
# 연동을 마치면 돌아갈 앱 화면 (frontend 혈당측정기 연동 화면)
APP_SENSOR_PATH = "/settings/glucose-meter?connected=1"
# CGM은 5분마다 1건이므로 기본은 하루치, 최대는 30일치다.
READINGS_DEFAULT_LIMIT = 288
READINGS_MAX_LIMIT = 288 * 30
# 직접 입력: 케어센스 에어 측정 범위와 같은 40~500 mg/dL, 지난 24시간 안 (12-22 결정)
MANUAL_RANGE = (40, 500)
MANUAL_LOOKBACK = timedelta(hours=24)
CLOCK_SKEW = timedelta(minutes=5)  # 휴대폰 시계가 조금 빠른 경우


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
            if request.user.role == User.Role.SENIOR:
                # 측정기를 연동한 날 = 등록한 날. 기록이 아직 없으면 앱에서 다시 등록한다.
                try:
                    register_sensor(request.user, client)
                except NoSensorData:
                    pass
    except DexcomAuthError as exc:
        return _message(str(exc), 400)
    except DexcomError as exc:
        logger.warning("덱스콤 연결 실패: %s", exc)
        return _message(str(exc), 502)
    return redirect(APP_SENSOR_PATH)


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


READING_FIELDS = ("reading_id", "measured_at", "value_mg_dl", "glucose_level", "reading_source", "moment")
MOMENT_MAX = 20


@never_cache
@require_http_methods(["GET", "POST"])
def readings(request):
    """GET: 로그인한 본인의 혈당 기록을 최신순으로 (기간은 start 이상, end 미만). POST: 사용자가 직접 입력."""
    # 화면이 아닌 앱이 부르는 주소라 로그인 페이지로 보내지 않고 401로 알린다.
    if not request.user.is_authenticated:
        return _message("로그인이 필요합니다.", 401)
    if request.method == "POST":
        return _add_manual_reading(request)
    return list_readings(request, request.user)


def list_readings(request, member):
    """보호자용(/api/care/<link_id>/glucose/readings/)도 같은 모양으로 쓴다."""
    try:
        start = _datetime_param(request, "start")
        end = _datetime_param(request, "end")
        limit = _limit_param(request)
    except ValueError as exc:
        return _message(str(exc), 400)
    if start and end and start >= end:
        return _message("start는 end보다 앞서야 합니다.", 400)

    queryset = GlucoseReading.objects.filter(member=member)
    if start:
        queryset = queryset.filter(measured_at__gte=start)
    if end:
        queryset = queryset.filter(measured_at__lt=end)
    # 한 건 더 읽어 뒤에 남은 기록이 있는지 확인한다.
    rows = list(
        queryset.order_by("-measured_at", "-reading_id").values(*READING_FIELDS)[: limit + 1]
    )
    return JsonResponse({"readings": rows[:limit], "has_more": len(rows) > limit})


def _add_manual_reading(request):
    """사용자가 손끝 혈당측정기 등으로 잰 값을 직접 넣는다. 구간은 서버가 계산한다.

    본문: {"value_mg_dl": 120, "measured_at": "2026-12-23T08:30:00+09:00"(없으면 지금), "moment": "공복"(선택)}
    """
    user = request.user
    if user.role != User.Role.SENIOR:
        return _message("사용자만 혈당을 입력할 수 있어요.", 403)
    payload = _payload(request)
    if payload is None:
        return _message("혈당 수치를 넣어 주세요.", 400)
    reading = GlucoseReading(member=user, reading_source=GlucoseReading.Source.MANUAL, measured_at=timezone.now())
    if failure := _apply_manual(reading, payload, new=True):
        return failure
    try:
        with transaction.atomic():
            reading.save()
            glucose_alerts(user, [reading])
    except IntegrityError:
        return _message("같은 시각에 입력한 혈당이 있어요.", 400)
    return _reading_json(reading, 201)


def _payload(request):
    try:
        payload = json.loads(request.body)
    except (ValueError, RecursionError):
        return None
    return payload if isinstance(payload, dict) else None


def _reading_json(reading, status=200):
    data = {field: getattr(reading, field) for field in READING_FIELDS}
    return JsonResponse(data, status=status, json_dumps_params={"ensure_ascii": False})


def _apply_manual(reading, payload, new):
    """보낸 칸만 검사해 바꾼다(새 기록은 수치가 꼭 있어야 한다). 틀리면 400 응답."""
    if new or "value_mg_dl" in payload:
        value = payload.get("value_mg_dl")
        low, high = MANUAL_RANGE
        # bool은 int의 하위 형식이라 따로 막는다.
        if type(value) is not int or not low <= value <= high:
            return _message(f"혈당은 {low}~{high} 사이 숫자로 넣어 주세요.", 400)
        reading.value_mg_dl = value
        reading.glucose_level = level_for(value)
    if payload.get("measured_at") is not None:
        raw = payload["measured_at"]
        measured_at = parse_datetime(raw) if isinstance(raw, str) else None
        if measured_at is None or timezone.is_naive(measured_at):
            return _message("측정 시각을 다시 골라 주세요.", 400)
        now = timezone.now()
        if not now - MANUAL_LOOKBACK <= measured_at <= now + CLOCK_SKEW:
            return _message("측정 시각은 지난 24시간 안에서 골라 주세요.", 400)
        reading.measured_at = measured_at
    if "moment" in payload:
        moment = payload["moment"]
        if moment is None:
            moment = ""
        if not isinstance(moment, str) or len(moment.strip()) > MOMENT_MAX:
            return _message(f"측정 시점은 {MOMENT_MAX}자 이하로 넣어 주세요.", 400)
        reading.moment = moment.strip()
    return None


@never_cache
@require_http_methods(["PATCH", "DELETE"])
def reading_detail(request, reading_id):
    """직접 입력한 기록만 고치거나 지운다. 측정기 기록은 403. 이미 보낸 위급 알림은 지우지 않는다."""
    if not request.user.is_authenticated:
        return _message("로그인이 필요합니다.", 401)
    reading = GlucoseReading.objects.filter(pk=reading_id, member=request.user).first()
    if reading is None:
        return _message("혈당 기록을 찾을 수 없어요.", 404)
    if reading.reading_source != GlucoseReading.Source.MANUAL:
        return _message("측정기가 잰 기록은 고칠 수 없어요.", 403)
    if request.method == "DELETE":
        reading.delete()
        return _message("혈당 기록을 지웠어요.")
    payload = _payload(request)
    if payload is None:
        return _message("입력한 값을 다시 확인해 주세요.", 400)
    if failure := _apply_manual(reading, payload, new=False):
        return failure
    try:
        with transaction.atomic():
            reading.save()
    except IntegrityError:
        return _message("같은 시각에 입력한 혈당이 있어요.", 400)
    return _reading_json(reading)


def _sensor_data(item):
    return {
        "sensor_name": item.sensor_name,
        "serial_no": item.serial_no,
        "connected_on": item.connected_on.isoformat(),
        "wear_days": item.wear_days,
        "connected": item.connected,
        "last_received_at": item.last_received_at and item.last_received_at.isoformat(),
    }


def _sensor_json(item, status=200):
    return JsonResponse(
        item and _sensor_data(item), safe=False, status=status, json_dumps_params={"ensure_ascii": False}
    )


@never_cache
@require_http_methods(["GET", "POST", "PATCH"])
def sensor(request):
    """지금 쓰는 혈당측정기. GET: 없으면 null / POST: 연동된 측정기 등록·교체 / PATCH: 사용 기간 · 붙인 날 바꾸기."""
    if not request.user.is_authenticated:
        return _message("로그인이 필요합니다.", 401)
    if request.method == "GET":
        return _sensor_json(CgmSensor.objects.filter(member=request.user).first())
    if request.user.role != User.Role.SENIOR:
        return _message("사용자만 혈당측정기를 등록할 수 있어요.", 403)
    if request.method == "POST":
        return _register_sensor(request.user)
    return change_sensor(request, request.user)


def change_sensor(request, member):
    """PATCH {wear_days?, connected_on?}. 보호자용(주보호자)도 같이 쓴다."""
    item = CgmSensor.objects.filter(member=member).first()
    if item is None:
        return _message("연결된 혈당측정기가 없어요.", 404)
    payload = _payload(request)
    if not payload or not {"wear_days", "connected_on"} & payload.keys():
        return _message("바꿀 값을 넣어 주세요.", 400)
    if "wear_days" in payload:
        wear_days = payload["wear_days"]
        # bool은 int의 하위 형식이라 따로 막는다.
        if type(wear_days) is not int or not 1 <= wear_days <= CgmSensor.MAX_WEAR_DAYS:
            return _message(f"사용 기간은 1~{CgmSensor.MAX_WEAR_DAYS}일로 정해 주세요.", 400)
        item.wear_days = wear_days
    if "connected_on" in payload:
        try:
            connected_on = date.fromisoformat(payload["connected_on"])
        except (TypeError, ValueError):
            connected_on = None
        if connected_on is None or connected_on > timezone.localdate():
            return _message("붙인 날은 오늘이나 지난 날로 골라 주세요.", 400)
        item.connected_on = connected_on
    item.save(update_fields=["wear_days", "connected_on"])
    return _sensor_json(item)


def _register_sensor(user):
    try:
        with dexcom_client() as client:
            item = register_sensor(user, client)
    except NoCgmConnection:
        # 앱은 이 응답을 받으면 측정기 연동 화면(시연: 덱스콤 로그인)으로 보낸다.
        return _message("혈당측정기 연동이 필요해요.", 409)
    except NoSensorData:
        return _message("혈당측정기에서 받은 기록이 아직 없어요. 잠시 후 다시 시도해 주세요.", 400)
    except DexcomAuthError:
        return _message("혈당측정기 연동이 끊겼어요. 다시 연동해 주세요.", 409)
    except DexcomError as exc:
        logger.warning("측정기 등록 실패: %s", exc)
        return _message("혈당측정기 정보를 받아오지 못했어요. 잠시 후 다시 시도해 주세요.", 502)
    return _sensor_json(item)
