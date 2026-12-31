"""일정 API. 반복 일정은 한 줄로 저장하고 조회할 때 날짜마다 한 줄씩 펼친다.

- 고치기 · 지우기는 반복 일정 전체에 적용한다 ("이 날만"은 아직 안 정함).
- 반복 일정을 지우면 지난 완료 기록을 남기려고 어제로 끝낸다. 오늘 이후에 시작하는 일정과 한 번짜리는 지운다.
- 읽기 · 저장 함수는 보호자용(/api/care/<link_id>/schedules/)에서도 같이 쓴다.
"""

from datetime import date, time, timedelta

from django.db.models import Q
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_http_methods, require_POST

from apps.accounts.views import BadInput, _body, _json, _message, _text

from .models import Schedule, ScheduleDone

MAX_DAYS = 100  # 병원 리포트가 90일을 부른다
TITLE_MAX = 50
MEMO_MAX = 200
NOT_FOUND = "일정을 찾을 수 없어요."


def _day(value, message="날짜를 다시 확인해 주세요."):
    try:
        if isinstance(value, str):
            return date.fromisoformat(value)
    except ValueError:
        pass
    raise BadInput(message)


def _weekday(day):
    """0(일)~6(토). 파이썬 weekday()는 월요일이 0이다."""
    return (day.weekday() + 1) % 7


def occurs_on(schedule, day):
    if day < schedule.date or (schedule.end_date and day > schedule.end_date):
        return False
    if schedule.repeat == Schedule.Repeat.NONE:
        return day == schedule.date
    if schedule.repeat == Schedule.Repeat.WEEKLY:
        return _weekday(day) in schedule.weekdays
    return True


def expand(member, start, end):
    """start~end(둘 다 포함) 일정을 날짜마다 한 줄씩 → 날짜 · 시간 순."""
    return expand_many([member.pk], start, end)[member.pk]


def expand_many(member_ids, start, end):
    """여러 사람의 일정을 쿼리 2번으로 펼친다 → {회원번호: [한 줄, ...]}. 보호자 홈 카드용."""
    schedules = list(
        Schedule.objects.filter(member_id__in=member_ids, date__lte=end)
        .filter(Q(end_date__isnull=True) | Q(end_date__gte=start))
        .exclude(repeat=Schedule.Repeat.NONE, date__lt=start)
    )
    done = set(
        ScheduleDone.objects.filter(schedule__in=schedules, done_on__range=(start, end)).values_list(
            "schedule_id", "done_on"
        )
    )
    rows = {member_id: [] for member_id in member_ids}
    for offset in range((end - start).days + 1):
        day = start + timedelta(days=offset)
        for item in schedules:
            if occurs_on(item, day):
                rows[item.member_id].append(_row(item, day, (item.schedule_id, day) in done))
    for items in rows.values():
        items.sort(key=lambda row: (row["date"], row["time"], row["schedule_id"]))
    return rows


def _row(item, day, done):
    return {
        "schedule_id": item.schedule_id,
        "kind": item.kind,
        "title": item.title,
        "memo": item.memo,
        "date": day.isoformat(),
        "time": item.time.strftime("%H:%M"),
        "done": done,
        "repeat": item.repeat,
        "weekdays": item.weekdays,
    }


def _range(request):
    start = _day(request.GET.get("from"), "from과 to를 YYYY-MM-DD로 넣어 주세요.")
    end = _day(request.GET.get("to"), "from과 to를 YYYY-MM-DD로 넣어 주세요.")
    if start > end:
        raise BadInput("from은 to보다 앞이어야 해요.")
    if (end - start).days >= MAX_DAYS:
        raise BadInput(f"한 번에 {MAX_DAYS}일까지 볼 수 있어요.")
    return start, end


def _time(value):
    try:
        if isinstance(value, str) and len(value) == 5:
            return time.fromisoformat(value)
    except ValueError:
        pass
    raise BadInput("시간을 다시 골라 주세요.")


def _apply(item, payload):
    """보낸 칸만 바꾼다. 새 일정이면 종류 · 제목 · 날짜 · 시간이 꼭 있어야 한다."""
    if "kind" in payload or item.pk is None:
        if payload.get("kind") not in Schedule.Kind.values:
            raise BadInput("일정 종류를 골라 주세요.")
        item.kind = payload["kind"]
    if "title" in payload or item.pk is None:
        title = _text(payload, "title")
        if len(title) > TITLE_MAX:
            raise BadInput(f"제목은 {TITLE_MAX}자 이하로 넣어 주세요.")
        item.title = title
    if "memo" in payload:
        memo = _text(payload, "memo", required=False)
        if len(memo) > MEMO_MAX:
            raise BadInput(f"메모는 {MEMO_MAX}자 이하로 넣어 주세요.")
        item.memo = memo
    if "date" in payload or item.pk is None:
        item.date = _day(payload.get("date"))
    if "time" in payload or item.pk is None:
        item.time = _time(payload.get("time"))
    if "repeat" in payload:
        if payload["repeat"] not in Schedule.Repeat.values:
            raise BadInput("반복을 다시 골라 주세요.")
        item.repeat = payload["repeat"]
    if "weekdays" in payload:
        days = payload["weekdays"]
        if not isinstance(days, list) or any(type(d) is not int or not 0 <= d <= 6 for d in days):
            raise BadInput("반복 요일을 다시 골라 주세요.")
        item.weekdays = sorted(set(days))
    if item.repeat == Schedule.Repeat.WEEKLY and not item.weekdays:
        raise BadInput("반복할 요일을 골라 주세요.")
    if item.repeat != Schedule.Repeat.WEEKLY:
        item.weekdays = []
    item.save()


def list_or_add(request, member, editable):
    """GET ?from=&to= → {schedules}. POST → 만든 일정(첫 날짜 기준 한 줄)."""
    try:
        if request.method == "GET":
            start, end = _range(request)
            return _json({"schedules": expand(member, start, end)})
        if not editable:
            return _message("주보호자만 일정을 바꿀 수 있어요.", 403)
        payload = _body(request)
        if payload is None:
            raise BadInput("입력한 값을 다시 확인해 주세요.")
        item = Schedule(member=member)
        _apply(item, payload)
    except BadInput as exc:
        return _message(str(exc), 400)
    response = _json(_row(item, item.date, False))
    response.status_code = 201
    return response


def change_or_delete(request, member, editable, schedule_id):
    """PATCH: 바뀐 칸만 (반복이면 전체). DELETE: 지우기."""
    item = Schedule.objects.filter(pk=schedule_id, member=member).first()
    if item is None:
        return _message(NOT_FOUND, 404)
    if not editable:
        return _message("주보호자만 일정을 바꿀 수 있어요.", 403)
    if request.method == "DELETE":
        yesterday = timezone.localdate() - timedelta(days=1)
        if item.repeat != Schedule.Repeat.NONE and item.date <= yesterday:
            item.end_date = yesterday
            item.save(update_fields=["end_date"])
        else:
            item.delete()
        return _message("일정을 지웠어요.")
    payload = _body(request)
    try:
        if payload is None:
            raise BadInput("입력한 값을 다시 확인해 주세요.")
        _apply(item, payload)
    except BadInput as exc:
        return _message(str(exc), 400)
    return _json(_row(item, item.date, False))


def _senior(request):
    if not request.user.is_authenticated:
        return _message("로그인이 필요합니다.", 401)
    if not request.user.is_senior:
        return _message("사용자만 쓸 수 있어요.", 403)
    return None


@never_cache
@require_http_methods(["GET", "POST"])
def schedules(request):
    if denied := _senior(request):
        return denied
    return list_or_add(request, request.user, editable=True)


@never_cache
@require_http_methods(["PATCH", "DELETE"])
def schedule_detail(request, schedule_id):
    if denied := _senior(request):
        return denied
    return change_or_delete(request, request.user, True, schedule_id)


@never_cache
@require_POST
def done(request, schedule_id):
    """{date, done}: 그 날만 했음 · 되돌리기. 오늘 이후 날짜는 표시하지 않는다."""
    if denied := _senior(request):
        return denied
    item = Schedule.objects.filter(pk=schedule_id, member=request.user).first()
    if item is None:
        return _message(NOT_FOUND, 404)
    payload = _body(request) or {}
    try:
        day = _day(payload.get("date"))
        if type(payload.get("done")) is not bool:
            raise BadInput("했는지 여부를 다시 보내 주세요.")
        if not occurs_on(item, day):
            raise BadInput("그 날에는 없는 일정이에요.")
        if day > timezone.localdate():
            raise BadInput("오늘 이후 일정은 아직 표시할 수 없어요.")
    except BadInput as exc:
        return _message(str(exc), 400)
    if payload["done"]:
        ScheduleDone.objects.get_or_create(schedule=item, done_on=day)
    else:
        ScheduleDone.objects.filter(schedule=item, done_on=day).delete()
    return _json(_row(item, day, payload["done"]))
