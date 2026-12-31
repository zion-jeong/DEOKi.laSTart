from django.conf import settings
from django.db import models

from .encryption import EncryptedTextField


class CgmSource(models.TextChoices):
    DEXCOM_SANDBOX = "dexcom_sandbox", "덱스콤 샌드박스"


class CgmConnection(models.Model):
    """사용자별 CGM 계정 연결. 토큰은 앱·로그·관리자 화면으로 내보내지 않는다."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="cgm_connections"
    )
    source = models.CharField("출처", max_length=30, choices=CgmSource.choices)
    access_token = EncryptedTextField()
    refresh_token = EncryptedTextField()
    access_token_expires_at = models.DateTimeField()
    last_synced_at = models.DateTimeField("마지막 동기화", null=True, blank=True)
    created_at = models.DateTimeField("연결 시각", auto_now_add=True)

    class Meta:
        verbose_name = verbose_name_plural = "CGM 연결"
        constraints = [
            models.UniqueConstraint(fields=["user", "source"], name="uniq_cgm_user_source")
        ]

    def __str__(self):
        return f"{self.user} - {self.get_source_display()}"


class CgmSensor(models.Model):
    """혈당측정기 glucose_cgmsensor. 지금 몸에 붙인 측정기. 사용자마다 하나이고, 앱에서 연결하면 등록된다."""

    CARESENS_AIR = "케어센스 에어"
    # 케어센스 에어 사용설명서: Useful life Up to 15 days
    MAX_WEAR_DAYS = 15

    sensor_id = models.BigAutoField("측정기번호", primary_key=True)
    member = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="cgm_sensor", verbose_name="회원번호"
    )
    sensor_name = models.CharField("측정기 이름", max_length=50, default=CARESENS_AIR)
    serial_no = models.CharField("일련번호", max_length=50)
    connected_on = models.DateField("연동된 날")
    wear_days = models.PositiveSmallIntegerField("사용 기간(일)", default=MAX_WEAR_DAYS)
    connected = models.BooleanField("연결 여부", default=True)
    last_received_at = models.DateTimeField("마지막 수신 시각", null=True, blank=True)

    class Meta:
        verbose_name = verbose_name_plural = "혈당측정기"

    def __str__(self):
        return f"{self.member_id} {self.sensor_name}"


class GlucoseReading(models.Model):
    """혈당 기록 glucose_glucosereading. 측정기 연동 값과 앱 직접 입력 값."""

    class Source(models.TextChoices):
        CGM = "cgm", "측정기"
        MANUAL = "manual", "직접 입력"

    class Level(models.TextChoices):
        """국제 합의 5구간 + 측정 범위 밖 2개. 기준은 levels.py"""

        VERY_LOW = "very_low", "매우 낮음"
        LOW = "low", "낮음"
        TARGET = "target", "목표"
        HIGH = "high", "높음"
        VERY_HIGH = "very_high", "매우 높음"
        OUT_LOW = "out_low", "범위 밖 낮음"
        OUT_HIGH = "out_high", "범위 밖 높음"

    reading_id = models.BigAutoField("혈당기록번호", primary_key=True)
    member = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="glucose_readings", verbose_name="회원번호"
    )
    reading_source = models.CharField("입력 방법", max_length=30, choices=Source.choices)
    measured_at = models.DateTimeField("측정 시각")
    # 측정 범위(40~500) 밖이면 숫자 없이 out_low·out_high로만 온다.
    value_mg_dl = models.PositiveSmallIntegerField("혈당 값(mg/dL)", null=True, blank=True)
    glucose_level = models.CharField("혈당 구간", max_length=10, choices=Level.choices)
    # 직접 입력 때 고르는 측정 시점 글자 ("공복", "식후 2시간", 직접 쓴 글)
    moment = models.CharField("측정 시점", max_length=20, blank=True, default="")
    reading_saved_at = models.DateTimeField("저장 시각", auto_now_add=True)

    class Meta:
        verbose_name = verbose_name_plural = "혈당 기록"
        ordering = ["-measured_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["member", "reading_source", "measured_at"], name="glucose_reading_uniq"
            ),
            models.CheckConstraint(
                condition=models.Q(reading_source__in=["cgm", "manual"]), name="glucose_reading_source_check"
            ),
            models.CheckConstraint(
                condition=models.Q(
                    glucose_level__in=["very_low", "low", "target", "high", "very_high", "out_low", "out_high"]
                ),
                name="glucose_level_check",
            ),
        ]
        indexes = [models.Index(fields=["member", "-measured_at"], name="glucose_user_time_idx")]

    def __str__(self):
        return f"{self.member_id} {self.measured_at:%Y-%m-%d %H:%M} {self.value_mg_dl}"


class SensorReminder(models.Model):
    """센서 교체 알림을 보냈다는 표시. 같은 알림이 두 번 가지 않게 한다."""

    class Kind(models.TextChoices):
        BEFORE = "before", "2일 전"
        MISSED = "missed", "당일 저녁까지 교체 안 함"

    reminder_id = models.BigAutoField("교체알림번호", primary_key=True)
    sensor = models.ForeignKey(CgmSensor, on_delete=models.CASCADE, related_name="reminders", verbose_name="측정기번호")
    kind = models.CharField("종류", max_length=10, choices=Kind.choices)
    replace_on = models.DateField("바꿀 날")
    sent_at = models.DateTimeField("보낸 시각", auto_now_add=True)

    class Meta:
        verbose_name = verbose_name_plural = "센서 교체 알림"
        constraints = [
            models.UniqueConstraint(fields=["sensor", "kind", "replace_on"], name="sensor_reminder_once"),
            models.CheckConstraint(condition=models.Q(kind__in=["before", "missed"]), name="sensor_reminder_kind_check"),
        ]
