"""앱용 로그인 API. 세션 쿠키로 로그인 상태를 유지하고 CSRF는 Django 미들웨어가 검사한다."""

import hashlib
import json

from django.contrib.auth import login, logout
from django.contrib.auth.forms import AuthenticationForm
from django.core.cache import cache
from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST

MAX_FAILURES = 10
FAILURE_WINDOW_SECONDS = 5 * 60


def _message(detail, status=200):
    return JsonResponse({"detail": detail}, status=status, json_dumps_params={"ensure_ascii": False})


def _user_data(user):
    return {"id": user.pk, "username": user.username, "role": user.role}


def _failure_key(request, username):
    # 아이디만으로 잠그면 남이 일부러 틀려 본인을 막을 수 있어 접속 주소와 묶는다.
    raw = f"{request.META.get('REMOTE_ADDR', '')}|{username.strip().casefold()}"
    return "login-failures:" + hashlib.sha256(raw.encode("utf-8", "replace")).hexdigest()


def _credentials(request):
    try:
        payload = json.loads(request.body)
    except (ValueError, RecursionError):
        return None
    if not isinstance(payload, dict):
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
    return JsonResponse(_user_data(request.user))


@never_cache
@require_POST
def login_view(request):
    data = _credentials(request)
    if data is None:
        return _message("아이디와 비밀번호를 입력해 주세요.", 400)

    key = _failure_key(request, data["username"])
    if cache.get(key, 0) >= MAX_FAILURES:
        return _message("로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.", 429)

    form = AuthenticationForm(request, data=data)
    if not form.is_valid():
        if not cache.add(key, 1, FAILURE_WINDOW_SECONDS):
            try:
                cache.incr(key)
            except ValueError:  # 두 호출 사이에 기록이 만료된 경우
                cache.set(key, 1, FAILURE_WINDOW_SECONDS)
        # 아이디가 있는지 알려주지 않도록 실패 이유를 구분하지 않는다.
        return _message("아이디 또는 비밀번호가 올바르지 않습니다.", 401)

    cache.delete(key)
    login(request, form.get_user())
    return JsonResponse(_user_data(request.user))


@never_cache
@require_POST
def logout_view(request):
    logout(request)
    return _message("로그아웃했습니다.")
