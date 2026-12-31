"""보호자가 돌보는 분을 보는 API (/api/care/).

권한 (요청마다 DB에서 확인한다. 화면에서 버튼을 숨기는 것만 믿지 않는다):
- 승인된 내 연결이 아니면 404 (남의 데이터가 있는지 알려 주지 않는다)
- 일반 보호자도 모두 읽는다. 바꾸는 것은 주보호자만 (일반 보호자는 403)
- 돌보는 분의 개인정보(profile)는 주보호자만 읽고 고친다. 다른 응답에는 생년월일 · 이메일 · 주소를 넣지 않는다
요청과 값 모양은 사용자 본인용과 같다.
"""

from datetime import datetime, time, timedelta

from django.db import transaction
from django.utils import timezone
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_http_methods, require_POST

from apps.events.emergency import age_of
from apps.glucose.models import CgmSensor, GlucoseReading
from apps.glucose.views import READING_FIELDS, _sensor_json, change_sensor, list_readings
from apps.schedules.views import change_or_delete, expand_many, list_or_add

from .models import AlertSetting, CareAlertSetting, Guardianship, User
from .profile import _bad, health_data, phone_text, profile_data, save_health, save_profile
from .views import _body, _json, _message

NOT_FOUND = "연결 정보를 찾을 수 없어요."
PRIMARY_ONLY = "주보호자만 바꿀 수 있어요."


def care_link(request, link_id):
    """승인된 내 연결 → (연결, None). 아니면 (None, 401 · 404 응답)."""
    if not request.user.is_authenticated:
        return None, _message("로그인이 필요합니다.", 401)
    link = (
        Guardianship.objects.select_related("senior")
        .filter(pk=link_id, guardian=request.user, approved=True)
        .first()
    )
    if link is None:
        return None, _message(NOT_FOUND, 404)
    return link, None


def is_primary(link):
    return link.level == Guardianship.Level.PRIMARY


def _week(today):
    """오늘이 든 주 (일요일~토요일). 요일 번호가 0(일)부터라 맞춘다."""
    start = today - timedelta(days=(today.weekday() + 1) % 7)
    return start, start + timedelta(days=6)


@never_cache
@require_GET
def seniors(request):
    """GET /api/care/ → {seniors: [...]}. 사람 수와 상관없이 쿼리 수가 같다."""
    if not request.user.is_authenticated:
        return _message("로그인이 필요합니다.", 401)
    links = list(
        Guardianship.objects.filter(guardian=request.user, approved=True)
        .select_related("senior", "senior__robot", "senior__cgm_sensor")
        .order_by("linked_at", "link_id")
    )
    ids = [link.senior_id for link in links]
    today = timezone.localdate()
    week = expand_many(ids, *_week(today))
    since = timezone.make_aware(datetime.combine(today, time.min))  # 한국 시간 오늘 0시
    readings = {member_id: [] for member_id in ids}
    for row in (
        GlucoseReading.objects.filter(member_id__in=ids, measured_at__gte=since)
        .order_by("-measured_at", "-reading_id")
        .values("member_id", *READING_FIELDS)
    ):
        readings[row.pop("member_id")].append(row)
    return _json(
        {
            "seniors": [
                {
                    "link_id": link.link_id,
                    "name": link.senior.display_name,
                    "relation": link.relation,
                    "level": link.level,
                    "phone": phone_text(link.senior.phone),
                    "age": age_of(link.senior.birth_date),
                    "readings": readings[link.senior_id],
                    "schedules": week[link.senior_id],
                    "robot_connected": _robot_connected(link.senior),
                    "sensor_connected": _sensor_connected(link.senior),
                }
                for link in links
            ]
        }
    )


def _robot_connected(senior):
    robot = getattr(senior, "robot", None)
    return bool(robot and robot.connected)


def _sensor_connected(senior):
    try:
        return senior.cgm_sensor.connected
    except CgmSensor.DoesNotExist:
        return False


@never_cache
@require_http_methods(["GET", "PATCH"])
def profile(request, link_id):
    """돌보는 분의 개인정보 {name, birth_date, phone, email, address}. 주보호자만 (일반 보호자는 읽기도 403)."""
    link, failure = care_link(request, link_id)
    if failure:
        return failure
    if not is_primary(link):
        return _message("개인정보는 주보호자만 볼 수 있어요.", 403)
    senior = link.senior
    if request.method == "PATCH":
        payload = _body(request)
        if payload is None:
            return _message("입력한 값을 다시 확인해 주세요.", 400)
        # 이메일 · 아이디 · 비밀번호는 본인만 바꾼다
        if failure := _bad(lambda: save_profile(senior, payload, email=False)):
            return failure
    data = profile_data(senior)
    del data["username"]
    return _json(data)


@never_cache
@require_http_methods(["GET", "PUT"])
def health(request, link_id):
    link, failure = care_link(request, link_id)
    if failure:
        return failure
    if request.method == "PUT":
        if not is_primary(link):
            return _message(PRIMARY_ONLY, 403)
        payload = _body(request)
        if payload is None:
            return _message("입력한 값을 다시 확인해 주세요.", 400)
        if failure := _bad(lambda: save_health(link.senior, payload)):
            return failure
    return _json(health_data(link.senior))


@never_cache
@require_GET
def readings(request, link_id):
    link, failure = care_link(request, link_id)
    return failure or list_readings(request, link.senior)


@never_cache
@require_http_methods(["GET", "PATCH"])
def sensor(request, link_id):
    link, failure = care_link(request, link_id)
    if failure:
        return failure
    if request.method == "GET":
        return _sensor_json(CgmSensor.objects.filter(member=link.senior).first())
    if not is_primary(link):
        return _message(PRIMARY_ONLY, 403)
    return change_sensor(request, link.senior)


@never_cache
@require_http_methods(["GET", "POST"])
def schedules(request, link_id):
    link, failure = care_link(request, link_id)
    return failure or list_or_add(request, link.senior, is_primary(link))


@never_cache
@require_http_methods(["PATCH", "DELETE"])
def schedule_detail(request, link_id, schedule_id):
    link, failure = care_link(request, link_id)
    return failure or change_or_delete(request, link.senior, is_primary(link), schedule_id)


def _guardians(link, viewer):
    rows = link.senior.guardian_links.filter(approved=True).select_related("guardian").order_by("linked_at", "link_id")
    return {
        "guardians": [
            {
                "link_id": row.link_id,
                "name": row.guardian.display_name,
                "relation": row.relation,
                "level": row.level,
                "is_me": row.guardian_id == viewer.pk,
            }
            for row in rows
        ]
    }


@never_cache
@require_GET
def guardians(request, link_id):
    """그 분의 보호자 목록 (이름 · 관계 · 권한만)."""
    link, failure = care_link(request, link_id)
    return failure or _json(_guardians(link, request.user))


@never_cache
@require_POST
def hand_over(request, link_id):
    """주보호자가 같은 분의 다른 승인된 보호자에게 주보호자를 넘긴다. 나는 일반 보호자가 된다."""
    if not request.user.is_authenticated:
        return _message("로그인이 필요합니다.", 401)
    payload = _body(request) or {}
    with transaction.atomic():
        link = (
            Guardianship.objects.select_for_update()
            .select_related("senior")
            .filter(pk=link_id, guardian=request.user, approved=True)
            .first()
        )
        if link is None:
            return _message(NOT_FOUND, 404)
        User.objects.select_for_update().filter(pk=link.senior_id).first()
        if not is_primary(link):
            return _message("주보호자만 넘길 수 있어요.", 403)
        target_id = payload.get("guardian_link_id")
        target = (
            Guardianship.objects.select_for_update()
            .filter(pk=target_id, senior=link.senior, approved=True)
            .exclude(pk=link.pk)
            .first()
            if type(target_id) is int
            else None
        )
        if target is None:
            return _message("넘겨받을 보호자를 다시 골라 주세요.", 400)
        # 주보호자는 한 명뿐이라(guardianship_primary_idx) 나를 먼저 내린다
        link.level = Guardianship.Level.GENERAL
        link.save(update_fields=["level"])
        target.level = Guardianship.Level.PRIMARY
        target.save(update_fields=["level"])
    return _json(_guardians(link, request.user))


# ── 알림 설정 ──

MINE = {"glucose": "glucose_alert", "hospital": "hospital_alert", "missed": "missed_alert"}
SENIOR = {"schedule": "schedule_alarm", "measure": "measure_alarm"}


def _settings_data(mine, senior):
    return {
        "mine": {key: getattr(mine, field) for key, field in MINE.items()},
        "senior": {key: getattr(senior, field) for key, field in SENIOR.items()},
    }


@never_cache
@require_http_methods(["GET", "PATCH"])
def alert_settings(request, link_id):
    """{mine: {glucose, hospital, missed}, senior: {schedule, measure}}. 넘어짐 · 응급 119 · 혈당 위험은 끄는 칸이 없다."""
    link, failure = care_link(request, link_id)
    if failure:
        return failure
    mine, _ = CareAlertSetting.objects.get_or_create(link=link)
    senior, _ = AlertSetting.objects.get_or_create(member=link.senior)
    if request.method == "PATCH":
        if not is_primary(link):
            return _message(PRIMARY_ONLY, 403)
        payload = _body(request)
        if payload is None:
            return _message("알림 설정 값을 다시 확인해 주세요.", 400)
        changes = []
        for group, fields, target in (("mine", MINE, mine), ("senior", SENIOR, senior)):
            part = payload.get(group, {})
            if not isinstance(part, dict) or any(k not in fields or type(v) is not bool for k, v in part.items()):
                return _message("알림 설정 값을 다시 확인해 주세요.", 400)
            for key, value in part.items():
                setattr(target, fields[key], value)
            changes.append((target, [fields[key] for key in part]))
        for target, fields in changes:
            if fields:
                target.save(update_fields=fields)
    return _json(_settings_data(mine, senior))
