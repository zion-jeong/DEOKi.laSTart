"""센서 교체 알림 (worker가 1분마다 부른다).

- 바꿀 날(붙인 날 + 사용 기간) 2일 전 오전 9시부터 그날 안에: 사용자와 보호자에게 한 번
- 바꿀 날 저녁 8시까지 교체 기록(붙인 날 바꾸기 · 새 측정기 등록)이 없으면 보호자에게 한 번 더
"""

from datetime import time, timedelta

from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.alerts.models import Alert
from apps.alerts.push import push_later
from apps.alerts.services import notify_guardians

from .models import CgmSensor, SensorReminder

BEFORE_DAYS = 2
BEFORE_AT = time(9)
MISSED_AT = time(20)


def replace_on(sensor):
    return sensor.connected_on + timedelta(days=sensor.wear_days)


def send_due():
    """보낼 차례인 알림을 보낸다. 보낸 수를 돌려준다."""
    now = timezone.localtime()
    today, clock = now.date(), now.time()
    sent = 0
    for sensor in CgmSensor.objects.select_related("member"):
        day = replace_on(sensor)
        if today == day - timedelta(days=BEFORE_DAYS) and clock >= BEFORE_AT:
            sent += _send(sensor, SensorReminder.Kind.BEFORE, day)
        elif today == day and clock >= MISSED_AT:
            sent += _send(sensor, SensorReminder.Kind.MISSED, day)
    return sent


def _send(sensor, kind, day):
    member = sensor.member
    try:
        with transaction.atomic():
            SensorReminder.objects.create(sensor=sensor, kind=kind, replace_on=day)
            if kind == SensorReminder.Kind.BEFORE:
                alert = Alert.objects.create(
                    member=member, alert_type=Alert.Type.DEVICE, sent_at=timezone.now(),
                    message=f"혈당측정기 센서를 {day:%m월 %d일}에 바꿔 주세요 (2일 남았어요)",
                )
                push_later([alert])
                notify_guardians(member, Alert.Type.DEVICE, f"{member.display_name}님 센서를 {day:%m월 %d일}에 바꿔야 해요")
            else:
                notify_guardians(
                    member, Alert.Type.DEVICE, f"{member.display_name}님 오늘 센서를 바꿀 날인데 아직 교체 기록이 없어요"
                )
    except IntegrityError:  # 이미 보냄
        return 0
    return 1
