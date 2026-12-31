"""앱용 회원 API. 세션 쿠키로 로그인 상태를 유지하고 CSRF는 Django 미들웨어가 검사한다."""

import json
import re
from datetime import date

from django.contrib.auth import login, logout
from django.contrib.auth.forms import AuthenticationForm
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core import signing
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST

from .login_limit import is_locked
from .models import User

USERNAME_MAX = 20  # 형식 제한은 없고 길이만 본다 (12-31 프론트 전달)
PASSWORD_MIN = 4  # 가입 · 변경 · 찾기 모두 4글자 이상 (12-31 프론트 전달). 틀린 횟수는 login_limit이 막는다
PHONE_RULE = re.compile(r"^01[0-9]\d{7,8}$")
SIGNUP_ROLES = {User.Role.SENIOR, User.Role.GUARDIAN}
NAME_MAX = 20  # 명세서 회원 name VARCHAR(20)

# 비밀번호 찾기: 본인 확인 뒤 새 비밀번호를 정할 때까지 주는 시간
RESET_SALT = "accounts.password-reset"
RESET_MAX_AGE = 15 * 60


class BadInput(Exception):
    """화면에 그대로 보여줄 문구를 담아 400으로 돌려준다."""


def _message(detail, status=200):
    return JsonResponse({"detail": detail}, status=status, json_dumps_params={"ensure_ascii": False})


def _json(data):
    # 없는 데이터는 200 + null로 준다 (측정기 · 로봇 · 건강 정보 없음)
    return JsonResponse(data, safe=False, json_dumps_params={"ensure_ascii": False})


def user_data(user):
    data = {"member_id": user.member_id, "username": user.username, "role": user.role, "name": user.display_name}
    if user.is_senior:
        data["guardian_count"] = user.guardian_links.filter(approved=True).count()
    elif user.is_guardian:
        # 보호자 한 명이 사용자 5명까지 연결된다. 홈 화면은 아직 먼저 연결된 사용자 한 명만 쓴다.
        link = user.senior_links.filter(approved=True).select_related("senior").order_by("linked_at").first()
        data["linked_senior"] = {"name": link.senior.display_name} if link else None
        data["waiting_count"] = user.senior_links.filter(approved=False).count()  # 승인 기다리는 요청
    if user.is_senior:
        # 가입 뒤 건강 설문 → 주소 입력을 중간에 껐으면 다시 들어왔을 때 이어서 한다
        data["health_done"] = hasattr(user, "health")
        data["address_done"] = bool(user.address)
    if user.role:
        data["unread_alerts"] = user.alerts.filter(confirmed_at__isnull=True).count()  # 🔔 안 읽은 알림
    return data


def _body(request):
    try:
        payload = json.loads(request.body)
    except (ValueError, RecursionError):
        return None
    return payload if isinstance(payload, dict) else None


def _text(payload, key, required=True):
    value = payload.get(key, "")
    if not isinstance(value, str):
        raise BadInput("입력한 값을 다시 확인해 주세요.")
    value = value.strip()
    if required and not value:
        raise BadInput("빈칸을 모두 채워 주세요.")
    return value


def _phone(value):
    """010-1234-5678처럼 넣어도 숫자만 남겨 저장·비교한다."""
    digits = re.sub(r"\D", "", value)
    if not PHONE_RULE.match(digits):
        raise BadInput("휴대폰 번호를 다시 확인해 주세요.")
    return digits


def _check_password(password, user):
    if len(password) < PASSWORD_MIN:
        raise BadInput(f"비밀번호는 {PASSWORD_MIN}글자 이상으로 넣어 주세요.")
    try:
        validate_password(password, user)
    except ValidationError as exc:
        raise BadInput(exc.messages[0]) from exc


def _credentials(request):
    payload = _body(request)
    if payload is None:
        return None
    username, password = payload.get("username"), payload.get("password")
    if not all(isinstance(value, str) and value for value in (username, password)):
        return None
    return {"username": username, "password": password}


@never_cache
@ensure_csrf_cookie
@require_GET
def me(request):
    """현재 로그인한 회원. 앱이 처음 부르는 주소라 로그인 요청에 쓸 CSRF 쿠키도 함께 준다."""
    if not request.user.is_authenticated:
        return _message("로그인이 필요합니다.", 401)
    return _json(user_data(request.user))


@never_cache
@require_POST
def login_view(request):
    data = _credentials(request)
    if data is None:
        return _message("아이디와 비밀번호를 입력해 주세요.", 400)

    if is_locked(request, data["username"]):
        return _message("로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.", 429)

    form = AuthenticationForm(request, data=data)
    if not form.is_valid():
        # 아이디가 있는지 알려주지 않도록 실패 이유를 구분하지 않는다.
        return _message("아이디 또는 비밀번호가 올바르지 않습니다.", 401)

    login(request, form.get_user())
    return _json(user_data(request.user))


@never_cache
@require_POST
def logout_view(request):
    logout(request)
    return _message("로그아웃했습니다.")


@never_cache
@require_GET
def username_check(request):
    username = request.GET.get("username", "")
    taken = User.objects.filter(username__iexact=username).exists()
    return _json({"available": 0 < len(username.strip()) <= USERNAME_MAX and not taken})


@never_cache
@require_POST
def signup(request):
    """회원가입하고 바로 로그인한다. 보호자연결코드는 사용자가 코드 화면을 열 때 만든다."""
    payload = _body(request)
    if payload is None:
        return _message("입력한 값을 다시 확인해 주세요.", 400)
    try:
        user = _new_user(payload)
        with transaction.atomic():
            user.save()
    except BadInput as exc:
        return _message(str(exc), 400)
    except IntegrityError:  # 같은 아이디로 동시에 가입한 경우
        return _message("이미 쓰고 있는 아이디예요.", 400)

    login(request, user)
    return _json(user_data(user))


def _new_user(payload):
    """역할별 필수값을 검사해 저장 전 회원을 만든다.

    공통: 아이디·비밀번호·이름·휴대폰·개인정보 동의, 이메일(선택)
    사용자만: 생년월일·건강정보 동의 (보호자는 출생 정보를 받지 않는다)
    성별은 건강 정보에서 받는다. 예전 화면이 보내면 맞는 값일 때만 저장한다.
    """
    role = payload.get("role")
    if role not in SIGNUP_ROLES:
        raise BadInput("가입할 역할을 골라 주세요.")
    username = _text(payload, "username")
    if len(username) > USERNAME_MAX:
        raise BadInput(f"아이디는 {USERNAME_MAX}자 이하로 만들어 주세요.")
    if User.objects.filter(username__iexact=username).exists():
        raise BadInput("이미 쓰고 있는 아이디예요.")
    name = _text(payload, "name")
    if len(name) > NAME_MAX:
        raise BadInput(f"이름은 {NAME_MAX}자 이하로 넣어 주세요.")
    gender = payload.get("gender") if payload.get("gender") in User.Gender.values else None
    phone = _phone(_text(payload, "phone"))
    email = _email(payload)
    if payload.get("agreed") is not True:
        raise BadInput("개인정보 수집·이용에 동의해 주세요.")

    now = timezone.now()
    user = User(username=username, role=role, name=name, gender=gender, phone=phone, email=email, agreed_at=now)
    if role == User.Role.SENIOR:
        user.birth_date = _birth_date(payload)
        if payload.get("health_agreed") is not True:
            raise BadInput("건강정보 수집·이용에 동의해 주세요.")
        user.health_agreed_at = now

    password = payload.get("password")
    if not isinstance(password, str):
        raise BadInput("비밀번호를 입력해 주세요.")
    _check_password(password, user)
    user.set_password(password)
    return user


def _email(payload):
    """선택 입력. 비우면 빈 값."""
    email = _text(payload, "email", required=False)
    if email:
        try:
            validate_email(email)
        except ValidationError as exc:
            raise BadInput("이메일을 다시 확인해 주세요.") from exc
    return email


def _birth_date(payload):
    try:
        birth_date = date.fromisoformat(_text(payload, "birth_date"))
    except ValueError as exc:
        raise BadInput("생년월일을 다시 확인해 주세요.") from exc
    if not date(1900, 1, 1) <= birth_date <= timezone.localdate():
        raise BadInput("생년월일을 다시 확인해 주세요.")
    return birth_date


def _find_user(payload, with_username=False):
    """이름·휴대폰(비밀번호 찾기는 아이디까지)이 모두 맞는 활성 계정. 없으면 None."""
    users = User.objects.filter(
        name=_text(payload, "name"), phone=_phone(_text(payload, "phone")), is_active=True
    )
    if with_username:
        users = users.filter(username=_text(payload, "username"))
    return users.order_by("date_joined").first()


@never_cache
@require_POST
def find_username(request):
    payload = _body(request)
    if payload is None:
        return _message("입력한 값을 다시 확인해 주세요.", 400)
    try:
        user = _find_user(payload)
    except BadInput:
        user = None
    if user is None:
        return _message("입력한 정보와 맞는 계정이 없어요.", 404)
    masked = user.username[:3] + "*" * max(len(user.username) - 3, 1)
    return _json(
        {
            "name": user.display_name,
            "masked_username": masked,
            "joined_at": timezone.localdate(user.date_joined).isoformat(),
            "role": user.role,
        }
    )


@never_cache
@require_POST
def password_reset_verify(request):
    """아이디·이름·휴대폰이 맞으면 새 비밀번호를 정할 때 쓸 표(token)를 준다."""
    payload = _body(request)
    if payload is None:
        return _message("입력한 값을 다시 확인해 주세요.", 400)
    try:
        user = _find_user(payload, with_username=True)
    except BadInput:
        user = None
    if user is None:
        return _message("가입할 때 넣은 정보와 달라요.", 400)
    # 비밀번호를 바꾸면 Django 토큰이 무효가 되어 같은 표를 다시 쓸 수 없다.
    token = signing.dumps({"u": user.pk, "t": default_token_generator.make_token(user)}, salt=RESET_SALT)
    return _json({"token": token})


@never_cache
@require_POST
def password_reset(request):
    payload = _body(request)
    expired = _message("시간이 지났어요. 처음부터 다시 해 주세요.", 400)
    if payload is None or not isinstance(payload.get("token"), str):
        return expired
    try:
        data = signing.loads(payload["token"], salt=RESET_SALT, max_age=RESET_MAX_AGE)
        user = User.objects.get(pk=data["u"], is_active=True)
    except (signing.BadSignature, User.DoesNotExist, KeyError, TypeError):
        return expired
    if not default_token_generator.check_token(user, data.get("t")):
        return expired

    password = payload.get("password")
    try:
        if not isinstance(password, str):
            raise BadInput("비밀번호를 입력해 주세요.")
        _check_password(password, user)
    except BadInput as exc:
        return _message(str(exc), 400)
    user.set_password(password)
    user.save(update_fields=["password"])
    return _message("비밀번호를 바꿨어요.")
