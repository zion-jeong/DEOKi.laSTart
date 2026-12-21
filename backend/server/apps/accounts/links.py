"""보호자 연결 API. 당사자가 받은 6자리 코드를 보호자·요양보호사가 입력해 연결한다."""

from django.db import transaction
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_http_methods, require_POST

from .models import Guardianship, LinkCode, User
from .services import current_link_code, new_link_code
from .views import _body, _json, _message

WRONG_CODE = "코드가 맞지 않아요. 사용자 앱에 나온 숫자를 다시 확인해 주세요."


def _code_data(link_code):
    return {"code": link_code.code, "expires_at": link_code.expires_at.isoformat()}


@never_cache
@require_http_methods(["GET", "POST"])
def link_code(request):
    """GET: 지금 코드(없으면 새로) / POST: 새 코드로 바꾸기. 당사자만 쓸 수 있다."""
    if not request.user.is_authenticated:
        return _message("로그인이 필요합니다.", 401)
    if request.user.role != User.Role.SENIOR:
        return _message("사용자만 연결 코드를 받을 수 있어요.", 403)
    code = new_link_code(request.user) if request.method == "POST" else current_link_code(request.user)
    return _json(_code_data(code))


@never_cache
@require_POST
def link(request):
    """보호자·요양보호사가 코드로 당사자와 연결한다. 다른 당사자와 연결돼 있었다면 옮긴다."""
    user = request.user
    if not user.is_authenticated:
        return _message("로그인이 필요합니다.", 401)
    if not user.is_caregiver:
        return _message("보호자만 사용자와 연결할 수 있어요.", 403)
    payload = _body(request)
    code = payload.get("code") if payload else None
    if not isinstance(code, str):
        return _message(WRONG_CODE, 400)

    found = LinkCode.objects.filter(code=code.strip(), expires_at__gt=timezone.now()).first()
    if found is None:
        return _message(WRONG_CODE, 400)
    with transaction.atomic():
        # 두 보호자가 동시에 연결해 3명이 되지 않도록 당사자 줄을 잠근다.
        senior = User.objects.select_for_update().get(pk=found.senior_id)
        others = senior.guardianships.exclude(guardian=user).count()
        if others >= Guardianship.MAX_PER_SENIOR:
            return _message(f"이미 보호자 {Guardianship.MAX_PER_SENIOR}명이 연결되어 있어요.", 400)
        Guardianship.objects.update_or_create(guardian=user, defaults={"senior": senior})
    return _json({"senior": {"name": senior.display_name}})
