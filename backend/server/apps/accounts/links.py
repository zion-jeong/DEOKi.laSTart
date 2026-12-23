"""보호자 연결 API.

보호자가 사용자 이름 · 관계 · 보호자연결코드(10자리)로 요청하고, 사용자가 승인하면 연결된다.
- 거절 · 요청 취소 · 연결 해제는 모두 그 줄을 지운다 (사용자 · 보호자 둘 다 자기 연결만).
- 사용자당 보호자 3명(주보호자 1 + 일반보호자 2), 보호자당 사용자 5명. 승인된 연결만 센다.
- 처음 승인된 보호자가 주보호자. 사용자는 언제든 주보호자를 바꿀 수 있다.
- 주보호자 연결이 지워지면 남은 보호자 중 먼저 연결된 사람이 주보호자가 된다.
- 주보호자와 일반보호자의 권한 차이는 아직 없다 (주보호자 전용 기능이 생길 때 정함).
"""

from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_http_methods, require_POST

from apps.alerts.services import notify_link_request, settle_link_requests

from .models import Guardianship, User
from .services import new_link_code
from .views import BadInput, _body, _json, _message, _text

WRONG_SENIOR = "이름이나 코드가 맞지 않아요. 사용자 앱에 나온 이름과 숫자를 다시 확인해 주세요."
NOT_FOUND = "연결 정보를 찾을 수 없어요."
RELATION_MAX = 20
GUARDIANS_FULL = f"이 사용자는 보호자 {Guardianship.MAX_GUARDIANS_PER_SENIOR}명이 모두 연결되어 있어요."
SENIORS_FULL = f"사용자는 {Guardianship.MAX_SENIORS_PER_GUARDIAN}명까지 연결할 수 있어요."


def _login_required(request):
    if not request.user.is_authenticated:
        return _message("로그인이 필요합니다.", 401)
    return None


def _link_data(link, viewer):
    """보는 사람 기준으로 상대방 이름을 보낸다 (사용자는 보호자 이름, 보호자는 사용자 이름)."""
    other = link.guardian if viewer.is_senior else link.senior
    return {
        "link_id": link.link_id,
        "name": other.display_name,
        "relation": link.relation,
        "level": link.level,
        "approved": link.approved,
        "linked_at": link.linked_at.isoformat() if link.linked_at else None,
    }


def _approved_count(**filters):
    return Guardianship.objects.filter(approved=True, **filters).count()


def _own_link(user, link_id, lock=False):
    """로그인한 회원이 사용자나 보호자로 들어 있는 연결. 남의 연결은 없는 것처럼 다룬다."""
    links = Guardianship.objects.select_related("senior", "guardian")
    if lock:
        links = links.select_for_update(of=("self",))
    return links.filter(Q(senior=user) | Q(guardian=user), pk=link_id).first()


@never_cache
@require_http_methods(["GET", "POST"])
def link_code(request):
    """GET: 사용자의 보호자연결코드 (만료 없음). POST: 사용자가 원할 때 새 코드로 재발급.

    재발급하면 이전 코드로는 새 요청을 할 수 없다. 이미 연결된 보호자와 승인 대기 요청은 그대로 둔다.
    """
    if denied := _login_required(request):
        return denied
    user = request.user
    if not user.is_senior:
        return _message("사용자만 연결 코드를 받을 수 있어요.", 403)
    if request.method == "POST":
        user.link_code = new_link_code()
        user.save(update_fields=["link_code"])
    return _json({"code": user.link_code})


@never_cache
@require_http_methods(["GET", "POST"])
def links(request):
    """GET: 내 연결 목록(승인 대기 포함). POST: 보호자가 연결 요청."""
    if denied := _login_required(request):
        return denied
    user = request.user
    if request.method == "POST":
        return _request_link(request)
    if user.is_senior:
        rows = user.guardian_links.select_related("guardian").order_by("link_id")
        return _json({"guardians": [_link_data(link, user) for link in rows]})
    if user.is_guardian:
        rows = user.senior_links.select_related("senior").order_by("link_id")
        return _json({"seniors": [_link_data(link, user) for link in rows]})
    return _message("사용자나 보호자만 쓸 수 있어요.", 403)


def _request_link(request):
    user = request.user
    if not user.is_guardian:
        return _message("보호자만 연결을 요청할 수 있어요.", 403)
    payload = _body(request)
    if payload is None:
        return _message("빈칸을 모두 채워 주세요.", 400)
    try:
        senior_name = _text(payload, "senior_name")
        code = _text(payload, "code")
        relation = _text(payload, "relation")
    except BadInput as error:
        return _message(str(error), 400)
    if len(relation) > RELATION_MAX:
        return _message(f"관계는 {RELATION_MAX}자 이하로 넣어 주세요.", 400)

    with transaction.atomic():
        senior = User.objects.select_for_update().filter(link_code=code, role=User.Role.SENIOR).first()
        # 이름만 맞았는지 코드만 맞았는지 알려 주지 않는다.
        if senior is None or senior.name != senior_name:
            return _message(WRONG_SENIOR, 400)
        if Guardianship.objects.filter(senior=senior, guardian=user).exists():
            return _message("이미 연결했거나 승인을 기다리는 사용자예요.", 400)
        if _approved_count(senior=senior) >= Guardianship.MAX_GUARDIANS_PER_SENIOR:
            return _message(GUARDIANS_FULL, 400)
        if _approved_count(guardian=user) >= Guardianship.MAX_SENIORS_PER_GUARDIAN:
            return _message(SENIORS_FULL, 400)
        link = Guardianship.objects.create(senior=senior, guardian=user, relation=relation)
        notify_link_request(link)
    response = _json({"link": _link_data(link, user)})
    response.status_code = 201
    return response


@never_cache
@require_http_methods(["DELETE"])
def link_detail(request, link_id):
    """거절(사용자) · 요청 취소(보호자) · 연결 해제(둘 다). 줄을 지운다."""
    if denied := _login_required(request):
        return denied
    with transaction.atomic():
        link = _own_link(request.user, link_id, lock=True)
        if link is None:
            return _message(NOT_FOUND, 404)
        # 주보호자를 다시 정하는 동안 같은 사용자의 다른 변경을 막는다.
        User.objects.select_for_update().filter(pk=link.senior_id).first()
        was_primary = link.level == Guardianship.Level.PRIMARY
        senior = link.senior
        link.delete()
        if was_primary:
            successor = (
                senior.guardian_links.select_for_update()
                .filter(approved=True)
                .order_by("linked_at", "link_id")
                .first()
            )
            if successor:
                successor.level = Guardianship.Level.PRIMARY
                successor.save(update_fields=["level"])
        settle_link_requests(senior)
    return _message("연결 정보를 지웠어요.")


def _senior_link(request, link_id):
    """사용자 본인의 연결을 잠가서 가져온다. 실패하면 (None, 응답)."""
    if denied := _login_required(request):
        return None, denied
    if not request.user.is_senior:
        return None, _message("사용자만 할 수 있어요.", 403)
    User.objects.select_for_update().filter(pk=request.user.pk).first()
    link = (
        Guardianship.objects.select_for_update(of=("self",))
        .select_related("senior", "guardian")
        .filter(senior=request.user, pk=link_id)
        .first()
    )
    if link is None:
        return None, _message(NOT_FOUND, 404)
    return link, None


@never_cache
@require_POST
def approve(request, link_id):
    """사용자가 요청을 승인한다. 처음 승인된 보호자가 주보호자."""
    with transaction.atomic():
        link, failure = _senior_link(request, link_id)
        if failure:
            return failure
        if link.approved:
            return _message("이미 연결된 보호자예요.", 400)
        User.objects.select_for_update().filter(pk=link.guardian_id).first()
        if _approved_count(senior=link.senior) >= Guardianship.MAX_GUARDIANS_PER_SENIOR:
            return _message(f"보호자는 {Guardianship.MAX_GUARDIANS_PER_SENIOR}명까지 연결할 수 있어요.", 400)
        if _approved_count(guardian=link.guardian) >= Guardianship.MAX_SENIORS_PER_GUARDIAN:
            return _message(f"이 보호자는 사용자 {Guardianship.MAX_SENIORS_PER_GUARDIAN}명과 이미 연결되어 있어요.", 400)
        has_primary = link.senior.guardian_links.filter(level=Guardianship.Level.PRIMARY).exists()
        link.level = Guardianship.Level.GENERAL if has_primary else Guardianship.Level.PRIMARY
        link.approved = True
        link.linked_at = timezone.now()
        link.save(update_fields=["level", "approved", "linked_at"])
        settle_link_requests(link.senior)
    return _json({"link": _link_data(link, request.user)})


@never_cache
@require_POST
def make_primary(request, link_id):
    """사용자가 연결된 보호자 한 명을 주보호자로 바꾼다. 원래 주보호자는 일반보호자가 된다."""
    with transaction.atomic():
        link, failure = _senior_link(request, link_id)
        if failure:
            return failure
        if not link.approved:
            return _message("승인한 보호자만 주보호자로 정할 수 있어요.", 400)
        if link.level != Guardianship.Level.PRIMARY:
            # 주보호자는 한 명뿐이라(guardianship_primary_idx) 원래 주보호자를 먼저 내린다.
            link.senior.guardian_links.filter(level=Guardianship.Level.PRIMARY).update(
                level=Guardianship.Level.GENERAL
            )
            link.level = Guardianship.Level.PRIMARY
            link.save(update_fields=["level"])
    return _json({"link": _link_data(link, request.user)})
