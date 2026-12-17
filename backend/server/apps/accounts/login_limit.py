"""앱과 관리자 화면에 공통으로 적용하는 로그인 시도 제한."""

import hashlib
import unicodedata

from django.conf import settings
from django.contrib.auth.backends import ModelBackend
from django.contrib.auth.signals import user_logged_in, user_login_failed
from django.core.cache import cache
from django.core.exceptions import PermissionDenied
from django.dispatch import receiver

MAX_FAILURES = 10
WINDOW_SECONDS = 5 * 60


def _client_address(request):
    if settings.BEHIND_PROXY:
        # 마지막 값은 Caddy가 직접 확인해 적은 주소다. 그 앞은 방문자가 꾸며낼 수 있다.
        return request.META.get("HTTP_X_FORWARDED_FOR", "").rsplit(",", 1)[-1].strip()
    return request.META.get("REMOTE_ADDR", "")


def _key(request, username):
    # 아이디만으로 잠그면 남이 일부러 틀려 본인을 막을 수 있어 접속 주소와 묶는다.
    name = unicodedata.normalize("NFKC", username).strip().casefold()
    raw = f"{_client_address(request)}|{name}"
    return "login-failures:" + hashlib.sha256(raw.encode("utf-8", "replace")).hexdigest()


def is_locked(request, username):
    return cache.get(_key(request, username), 0) >= MAX_FAILURES


class RateLimitedModelBackend(ModelBackend):
    def authenticate(self, request, username=None, password=None, **kwargs):
        if request is not None and username and is_locked(request, username):
            raise PermissionDenied
        return super().authenticate(request, username=username, password=password, **kwargs)


@receiver(user_login_failed)
def _count_failure(credentials, request=None, **kwargs):
    if request is None or not credentials.get("username"):
        return
    key = _key(request, credentials["username"])
    if not cache.add(key, 1, WINDOW_SECONDS):
        try:
            cache.incr(key)
        except ValueError:  # 두 호출 사이에 기록이 만료된 경우
            cache.set(key, 1, WINDOW_SECONDS)


@receiver(user_logged_in)
def _clear_failures(user, request=None, **kwargs):
    if request is not None:
        cache.delete(_key(request, user.get_username()))
