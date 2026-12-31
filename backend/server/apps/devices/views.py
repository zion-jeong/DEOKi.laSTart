"""덕이 로봇 상태 · 등록과 덕이 일지 API.

로봇 소리 바꾸기 · 다시 연결은 장비 명령이라 apps/commands를 거친다 (여기서 장비로 보내지 않는다).
연결 여부 · 배터리는 게이트웨이(AI BOX)가 알려 줘야 바뀐다. 가짜 "연결됨"을 만들지 않는다.
"""

from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_http_methods, require_POST

from apps.accounts.care import care_link, is_primary
from apps.accounts.login_limit import add_failure, request_keys, too_many
from apps.accounts.views import BadInput, _body, _json, _message, _text
from apps.commands.services import request_command

from .models import JournalEntry, Robot

CODE_MAX_FAILURES = 5
JOURNAL_LIMIT_MAX = 100


def robot_data(robot):
    if robot is None:
        return None
    return {"connected": robot.connected, "battery": robot.battery, "volume": robot.volume}


def _senior(request):
    if not request.user.is_authenticated:
        return _message("로그인이 필요합니다.", 401)
    if not request.user.is_senior:
        return _message("사용자만 쓸 수 있어요.", 403)
    return None


def change_volume(request, member):
    """PATCH {volume: 0~100} → 명령을 남기고 지금 로봇 상태를 준다. 소리는 로봇이 바꿨다고 알려 줄 때 바뀐다."""
    robot = Robot.objects.filter(member=member).first()
    if robot is None:
        return _message("등록한 로봇이 없어요.", 404)
    volume = (_body(request) or {}).get("volume")
    if type(volume) is not int or not 0 <= volume <= 100:
        return _message("소리 크기는 0~100으로 정해 주세요.", 400)
    return _command(request, robot, "set_volume", {"volume": volume})


def _command(request, robot, command_type, params):
    command = request_command(robot, request.user, command_type, params)
    response = _json({**robot_data(robot), "command": {"command_id": command.command_id, "status": command.status}})
    response.status_code = 202
    return response


@never_cache
@require_http_methods(["GET", "POST", "PATCH"])
def robot(request):
    """GET: 내 로봇 {connected, battery, volume} 또는 null. POST {code}: 기기 코드 6자리로 등록. PATCH {volume}."""
    if denied := _senior(request):
        return denied
    if request.method == "GET":
        return _json(robot_data(Robot.objects.filter(member=request.user).first()))
    if request.method == "PATCH":
        return change_volume(request, request.user)
    return _register(request)


def _register(request):
    keys = request_keys(request, "robot-code")
    if too_many(keys, CODE_MAX_FAILURES):
        return _message("코드를 너무 많이 틀렸어요. 5분 뒤에 다시 해 주세요.", 429)
    try:
        code = _text(_body(request) or {}, "code")
    except BadInput as exc:
        return _message(str(exc), 400)
    with transaction.atomic():
        if Robot.objects.filter(member=request.user).exists():
            return _message("이미 등록한 로봇이 있어요.", 400)
        item = Robot.objects.select_for_update().filter(device_code=code, member__isnull=True).first()
        if item is None:
            for key in keys:
                add_failure(key)
            return _message("기기 코드가 맞지 않아요. 로봇 아래에 적힌 6자리를 다시 확인해 주세요.", 400)
        item.member, item.registered_at = request.user, timezone.now()
        item.save(update_fields=["member", "registered_at"])
    response = _json(robot_data(item))
    response.status_code = 201
    return response


@never_cache
@require_POST
def reconnect(request):
    if denied := _senior(request):
        return denied
    item = Robot.objects.filter(member=request.user).first()
    if item is None:
        return _message("등록한 로봇이 없어요.", 404)
    return _command(request, item, "reconnect", {})


@never_cache
@require_http_methods(["GET", "PATCH"])
def care_robot(request, link_id):
    """보호자용. 읽기는 모두, 소리 바꾸기는 주보호자만."""
    link, failure = care_link(request, link_id)
    if failure:
        return failure
    if request.method == "GET":
        return _json(robot_data(Robot.objects.filter(member=link.senior).first()))
    if not is_primary(link):
        return _message("주보호자만 바꿀 수 있어요.", 403)
    return change_volume(request, link.senior)


@never_cache
@require_GET
def journal(request, link_id):
    """덕이 일지 (최신순) ?before=<next_cursor>&limit=30 → {items: [{log_id, kind, text, at}], next_cursor}"""
    link, failure = care_link(request, link_id)
    if failure:
        return failure
    try:
        limit = int(request.GET.get("limit", 30))
    except ValueError:
        limit = 0
    if not 1 <= limit <= JOURNAL_LIMIT_MAX:
        return _message(f"limit은 1~{JOURNAL_LIMIT_MAX}이에요.", 400)
    rows = JournalEntry.objects.filter(member=link.senior)
    before = request.GET.get("before")
    if before is not None:
        cursor = rows.filter(pk=before).first() if before.isdigit() else None
        if cursor is None:
            return _message("목록을 처음부터 다시 불러와 주세요.", 400)
        # 보는 동안 새 기록이 생겨도 겹치거나 빠지지 않게 (시각, 번호)로 이어 받는다
        rows = rows.filter(Q(at__lt=cursor.at) | Q(at=cursor.at, log_id__lt=cursor.log_id))
    items = list(rows.order_by("-at", "-log_id")[: limit + 1])
    more = len(items) > limit
    items = items[:limit]
    return _json(
        {
            "items": [{"log_id": i.log_id, "kind": i.kind, "text": i.text, "at": i.at.isoformat()} for i in items],
            "next_cursor": str(items[-1].log_id) if more else None,
        }
    )
