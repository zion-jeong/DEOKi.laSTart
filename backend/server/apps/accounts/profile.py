"""내 정보 API: 개인정보 · 건강 정보 · 비밀번호 변경 · 탈퇴.

개인정보 · 건강 정보의 읽기 · 저장 함수는 보호자용(/api/care/<link_id>/...)에서도 같이 쓴다.
"""

import re

from django.contrib.auth import logout, update_session_auth_hash
from django.db import transaction
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_http_methods, require_POST

from apps.events.emergency import age_of

from .links import remove_link
from .login_limit import add_failure, request_keys, too_many
from .models import HealthInfo, User
from .views import NAME_MAX, BadInput, _birth_date, _body, _check_password, _email, _json, _message, _phone, _text

PASSWORD_MAX_FAILURES = 5
POSTCODE = re.compile(r"\d{5}")
HEIGHT_RANGE = (130, 200)
WEIGHT_RANGE = (20, 200)
GLUCOSE_LIMITS = (20, 500)
THRESHOLDS = ("very_low", "target_low", "target_high", "very_high")


def login_required(request):
    if not request.user.is_authenticated:
        return _message("로그인이 필요합니다.", 401)
    return None


def _bad(handler):
    """BadInput을 400 응답으로 바꾼다."""
    try:
        return handler()
    except BadInput as exc:
        return _message(str(exc), 400)


# ── 개인정보 ──


def phone_text(digits):
    """화면이 가운데를 가리려고 010-0000-0000 모양으로 받는다."""
    if len(digits) == 11:
        return f"{digits[:3]}-{digits[3:7]}-{digits[7:]}"
    if len(digits) == 10:
        return f"{digits[:3]}-{digits[3:6]}-{digits[6:]}"
    return digits


def address_data(user):
    if not user.address:
        return None
    return {"postcode": user.postcode, "road": user.address, "detail": user.address_detail}


def profile_data(user):
    data = {"username": user.username, "name": user.name, "phone": phone_text(user.phone), "email": user.email}
    if user.is_senior:
        data["birth_date"] = user.birth_date.isoformat() if user.birth_date else None
        data["address"] = address_data(user)
    return data


def _set_address(user, value):
    if value is None:
        user.postcode = user.address = user.address_detail = ""
        return
    if not isinstance(value, dict):
        raise BadInput("주소를 다시 확인해 주세요.")
    postcode = _text(value, "postcode", required=False) if "postcode" in value else user.postcode
    road = _text(value, "road", required=False) if "road" in value else user.address
    detail = _text(value, "detail", required=False) if "detail" in value else user.address_detail
    if postcode and not POSTCODE.fullmatch(postcode):
        raise BadInput("우편번호는 숫자 5자리예요.")
    if not road:
        raise BadInput("주소를 찾아 넣어 주세요.")
    if len(road) > 200 or len(detail) > 100:
        raise BadInput("주소가 너무 길어요.")
    user.postcode, user.address, user.address_detail = postcode, road, detail


def save_profile(user, payload, *, email=True):
    """바뀐 칸만 저장한다. 아이디는 못 바꾼다. 보호자는 생년월일 · 주소가 없다."""
    if "name" in payload:
        name = _text(payload, "name")
        if len(name) > NAME_MAX:
            raise BadInput(f"이름은 {NAME_MAX}자 이하로 넣어 주세요.")
        user.name = name
    if "phone" in payload:
        user.phone = _phone(_text(payload, "phone"))
    if email and "email" in payload:
        user.email = _email(payload)
    if user.is_senior:
        if "birth_date" in payload:
            user.birth_date = _birth_date(payload)
        if "address" in payload:
            _set_address(user, payload["address"])
    user.save()


@never_cache
@require_http_methods(["GET", "PATCH"])
def profile(request):
    """GET · PATCH /api/auth/profile/ → {username, name, phone, email, birth_date, address}"""
    if denied := login_required(request):
        return denied
    user = request.user
    if request.method == "PATCH":
        payload = _body(request)
        if payload is None:
            return _message("입력한 값을 다시 확인해 주세요.", 400)
        if failure := _bad(lambda: save_profile(user, payload)):
            return failure
    return _json(profile_data(user))


# ── 건강 정보 ──


def health_data(member):
    """아직 안 적었으면 None. 나이는 생년월일(개인정보)로 계산하고 생년월일은 주지 않는다."""
    info = HealthInfo.objects.filter(member=member).first()
    if info is None:
        return None
    return {
        "gender": member.gender,
        "age": age_of(member.birth_date),
        "height_cm": info.height_cm,
        "weight_kg": info.weight_kg,
        "diabetes_type": info.diabetes_type,
        **{key: getattr(info, key) for key in THRESHOLDS},
    }


def _number(payload, key, low, high, message):
    value = payload.get(key)
    # bool은 int의 하위 형식이라 따로 막는다. 소수는 반올림해 저장한다.
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not low <= value <= high:
        raise BadInput(message)
    return round(value)


def save_health(member, payload):
    """전체를 한 번에 저장한다(PUT). 목표 범위를 바꿔도 위급 알림 기준(54 · 250)은 그대로다."""
    if payload.get("gender") not in User.Gender.values:
        raise BadInput("성별을 골라 주세요.")
    if payload.get("diabetes_type") not in HealthInfo.DiabetesType.values:
        raise BadInput("당뇨 유형을 골라 주세요.")
    values = {
        "height_cm": _number(payload, "height_cm", *HEIGHT_RANGE, f"키는 {HEIGHT_RANGE[0]}~{HEIGHT_RANGE[1]}cm로 넣어 주세요."),
        "weight_kg": _number(payload, "weight_kg", *WEIGHT_RANGE, f"몸무게는 {WEIGHT_RANGE[0]}~{WEIGHT_RANGE[1]}kg으로 넣어 주세요."),
        "diabetes_type": payload["diabetes_type"],
    }
    for key in THRESHOLDS:
        if key in payload:
            values[key] = _number(payload, key, *GLUCOSE_LIMITS, "혈당 범위를 다시 확인해 주세요.")
        else:
            values[key] = HealthInfo._meta.get_field(key).default
    ordered = [values[key] for key in THRESHOLDS]
    if ordered != sorted(set(ordered)):
        raise BadInput("혈당 범위는 매우 낮음 < 목표 아래 < 목표 위 < 매우 높음 순서여야 해요.")
    with transaction.atomic():
        member.gender = payload["gender"]
        member.save(update_fields=["gender"])
        HealthInfo.objects.update_or_create(member=member, defaults=values)


@never_cache
@require_http_methods(["GET", "PUT"])
def health_info(request):
    """GET · PUT /api/health-info/ (사용자 본인). /api/health/는 서버 상태 확인용이라 주소가 다르다."""
    if denied := login_required(request):
        return denied
    if not request.user.is_senior:
        return _message("사용자만 건강 정보를 적을 수 있어요.", 403)
    if request.method == "PUT":
        payload = _body(request)
        if payload is None:
            return _message("입력한 값을 다시 확인해 주세요.", 400)
        if failure := _bad(lambda: save_health(request.user, payload)):
            return failure
    return _json(health_data(request.user))


# ── 비밀번호 변경 · 탈퇴 ──


def _password_ok(request, payload, key):
    """비밀번호 확인. 틀린 횟수는 회원 · 접속 주소마다 5분에 5번."""
    keys = request_keys(request, "password-check")
    if too_many(keys, PASSWORD_MAX_FAILURES):
        return _message("비밀번호를 너무 많이 틀렸어요. 5분 뒤에 다시 해 주세요.", 429)
    password = payload.get(key) if payload else None
    if not isinstance(password, str) or not request.user.check_password(password):
        for item in keys:
            add_failure(item)
        return _message("지금 비밀번호가 맞지 않아요.", 400)
    return None


@never_cache
@require_POST
def password_change(request):
    """{current_password, password}. 바꾼 뒤에도 로그인은 그대로."""
    if denied := login_required(request):
        return denied
    payload = _body(request)
    if failure := _password_ok(request, payload, "current_password"):
        return failure
    user = request.user
    password = payload.get("password")
    try:
        if not isinstance(password, str):
            raise BadInput("새 비밀번호를 넣어 주세요.")
        _check_password(password, user)
    except BadInput as exc:
        return _message(str(exc), 400)
    user.set_password(password)
    user.save(update_fields=["password"])
    update_session_auth_hash(request, user)
    return _message("비밀번호를 바꿨어요.")


@never_cache
@require_POST
def withdraw(request):
    """{password}. 사용자: 혈당 · 일정 · 알림 · 연결을 모두 지운다(로봇은 연결만 푼다).

    보호자: 내 계정과 설정만 지운다. 돌보는 분의 기록은 남고, 주보호자였으면 다음 보호자가 주보호자가 된다.
    """
    if denied := login_required(request):
        return denied
    if failure := _password_ok(request, _body(request), "password"):
        return failure
    user = request.user
    with transaction.atomic():
        if user.is_guardian:
            for link_id in list(user.senior_links.values_list("link_id", flat=True)):
                remove_link(user, link_id)
        user.delete()
    logout(request)
    return _message("탈퇴했어요. 그동안 고마웠어요.")

