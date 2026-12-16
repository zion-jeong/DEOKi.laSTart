import logging
import secrets

from django.contrib.auth.decorators import login_required
from django.http import JsonResponse
from django.shortcuts import redirect
from django.views.decorators.http import require_GET

from integrations.cgm.dexcom_sandbox.client import DexcomAuthError, DexcomError

from .services import connect_dexcom, dexcom_client

logger = logging.getLogger(__name__)
STATE_KEY = "dexcom_oauth_state"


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
