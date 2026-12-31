"""알림 만들기. 받는 회원마다 한 줄. 휴대폰 푸시와 다시 알림은 6-2에서 붙인다.

- 보호자 연결(link_request)은 사용자가, 나머지는 승인된 보호자 모두가 받는다.
- 혈당: 매우 낮음 · 범위 밖 낮음, 매우 높음 · 범위 밖 높음 단계에 처음 들어가면 위급(emergency).
  같은 단계가 이어지면 보내지 않고, 낮음 · 목표 · 높음으로 돌아오면 "돌아왔다" 안내(glucose).
  최근 1시간 안에 잰 기록만 알린다 (동기화로 지난 기록이 한꺼번에 들어와도 알리지 않게).
- 확인할 때까지 다시 보내는 것은 위급 · SOS만 (RESEND_TYPES, 1분 간격). 나머지는 한 번만 보낸다.
"""

from datetime import timedelta

from django.utils import timezone

from apps.accounts.models import Guardianship
from apps.glucose.models import GlucoseReading

from .models import Alert
from .push import RESEND_TYPES, push_later  # noqa: F401  확인할 때까지 1분마다 다시 보내는 종류 (12-23 결정)

Level = GlucoseReading.Level
VERY_LOW_STAGE = frozenset({Level.VERY_LOW, Level.OUT_LOW})
VERY_HIGH_STAGE = frozenset({Level.VERY_HIGH, Level.OUT_HIGH})
GLUCOSE_ALERT_WINDOW = timedelta(hours=1)
RANGE_NAME = {Level.LOW: "낮음", Level.TARGET: "목표", Level.HIGH: "높음"}


def notify_guardians(senior, alert_type, message, *, event=None, reading=None):
    """사용자와 승인된 연결이 있는 보호자 모두에게 알림. 받은 보호자 수를 돌려준다."""
    now = timezone.now()
    guardian_ids = Guardianship.objects.filter(senior=senior, approved=True).values_list("guardian_id", flat=True)
    alerts = [
        Alert(
            member_id=guardian_id,
            event=event,
            reading=reading,
            alert_type=alert_type,
            message=message,
            sent_at=now,
        )
        for guardian_id in guardian_ids
    ]
    Alert.objects.bulk_create(alerts)
    push_later(alerts)
    return len(alerts)


# ── 연결 요청 ──


def notify_linked(link):
    """보호자가 코드로 연결하면 사용자에게 알린다. 앱은 이 알림을 누르면 보호자 연결 관리로 간다."""
    alert = Alert.objects.create(
        member=link.senior,
        alert_type=Alert.Type.LINK_REQUEST,
        message=f"{link.guardian.display_name}님이 보호자로 연결됐어요",
        sent_at=timezone.now(),
    )
    push_later([alert])


def settle_link_requests(senior):
    """승인 기다리는 요청이 남지 않으면 연결 요청 알림을 확인한 것으로 둔다 (계속 다시 알리지 않게)."""
    if not Guardianship.objects.filter(senior=senior, approved=False).exists():
        Alert.objects.filter(
            member=senior, alert_type=Alert.Type.LINK_REQUEST, confirmed_at__isnull=True
        ).update(confirmed_at=timezone.now())


# ── 혈당 ──


def _stage(level):
    if level in VERY_LOW_STAGE:
        return "very_low"
    if level in VERY_HIGH_STAGE:
        return "very_high"
    return None


def _glucose_message(name, reading, stage):
    value = reading.value_mg_dl
    if stage == "very_low":
        return f"{name}님 혈당이 측정 범위보다 낮아요" if value is None else f"{name}님 혈당이 매우 낮아요 ({value} mg/dL)"
    if stage == "very_high":
        return f"{name}님 혈당이 측정 범위보다 높아요" if value is None else f"{name}님 혈당이 매우 높아요 ({value} mg/dL)"
    return f"{name}님 혈당이 {RANGE_NAME[reading.glucose_level]} 범위로 돌아왔어요 ({value} mg/dL)"


def glucose_alerts(member, readings):
    """새로 저장한 혈당 기록마다 바로 앞 기록과 단계를 비교해 알린다. 보낸 알림 묶음 수를 돌려준다.

    readings: 저장이 끝난(번호가 있는) GlucoseReading 목록. 수치가 없는 범위 밖 기록도 알린다.
    """
    since = timezone.now() - GLUCOSE_ALERT_WINDOW
    sent = 0
    for reading in sorted(readings, key=lambda r: (r.measured_at, r.reading_id)):
        if reading.measured_at < since:
            continue
        previous = (
            GlucoseReading.objects.filter(member=member, measured_at__lt=reading.measured_at)
            .order_by("-measured_at", "-reading_id")
            .first()
        )
        before = _stage(previous.glucose_level) if previous else None
        after = _stage(reading.glucose_level)
        if after == before:
            continue
        # 위험 단계에 들어가면 위급, 위험 단계에서 벗어나면 "돌아왔다" 안내
        alert_type = Alert.Type.EMERGENCY if after else Alert.Type.GLUCOSE
        notify_guardians(
            member, alert_type, _glucose_message(member.display_name, reading, after), reading=reading
        )
        if after == "very_low":
            # 사용자 화면의 저혈당 창 (보낸 지 5분 안 · 확인 전이면 뜬다)
            low = Alert.objects.create(
                member=member, reading=reading, alert_type=Alert.Type.GLUCOSE_LOW,
                message=_glucose_message("", reading, after).removeprefix("님 "), sent_at=timezone.now(),
            )
            push_later([low])
        sent += 1
    return sent
