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
    """지금 몸에 붙인 혈당측정기. 사용자마다 하나이고, 지금은 관리자 화면에서 등록한다."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="cgm_sensor", verbose_name="사용자"
    )
    name = models.CharField("측정기 이름", max_length=50)
    attached_on = models.DateField("붙인 날")
    wear_days = models.PositiveSmallIntegerField("쓸 수 있는 기간(일)")
    connected = models.BooleanField("앱과 연결됨", default=True)

    class Meta:
        verbose_name = verbose_name_plural = "혈당측정기"

    def __str__(self):
        return f"{self.user} {self.name}"


class GlucoseReading(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="glucose_readings"
    )
    source = models.CharField("출처", max_length=30, choices=CgmSource.choices)
    external_id = models.CharField("원본 기록 ID", max_length=100)
    measured_at = models.DateTimeField("측정 시각")
    # 측정 범위를 벗어나면 수치 없이 상태(low/high)만 올 수 있다.
    value_mg_dl = models.PositiveSmallIntegerField("혈당(mg/dL)", null=True, blank=True)
    status = models.CharField("상태", max_length=20, blank=True)
    trend = models.CharField("추세", max_length=30, blank=True)
    trend_rate = models.FloatField("변화율(mg/dL/분)", null=True, blank=True)
    created_at = models.DateTimeField("저장 시각", auto_now_add=True)

    class Meta:
        verbose_name = verbose_name_plural = "혈당 기록"
        ordering = ["-measured_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "source", "external_id"], name="uniq_glucose_external_record"
            )
        ]
        indexes = [models.Index(fields=["user", "-measured_at"], name="glucose_user_time_idx")]

    def __str__(self):
        return f"{self.user} {self.measured_at:%Y-%m-%d %H:%M} {self.value_mg_dl}"
