"""알림 alerts_alert. 표·칸 이름은 docs/TABLE_SPEC.md를 따른다.

받는 회원마다 한 줄. 연결 요청은 사용자가, 나머지는 보호자가 받는다.
확인 시각이 비어 있으면 다시 보낸다(혈당 "돌아왔다" 안내는 제외). 전송 기능은 6단계에서 만든다.
"""

from django.conf import settings
from django.db import models
from django.db.models import Q


class Alert(models.Model):
    class Type(models.TextChoices):
        EMERGENCY = "emergency", "위급"
        SOS = "sos", "SOS"
        SOS_CANCELED = "sos_canceled", "SOS 취소"
        GLUCOSE = "glucose", "혈당"
        NO_RECORD = "no_record", "미측정"
        LINK_REQUEST = "link_request", "연결 요청"

    alert_id = models.BigAutoField("알림번호", primary_key=True)
    member = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="alerts", verbose_name="회원번호"
    )
    # 원본 기록이 지워져도 보낸 알림 이력은 남긴다.
    event = models.ForeignKey(
        "events.Event", on_delete=models.SET_NULL, null=True, blank=True, related_name="alerts",
        verbose_name="이상징후번호",
    )
    reading = models.ForeignKey(
        "glucose.GlucoseReading", on_delete=models.SET_NULL, null=True, blank=True, related_name="alerts",
        verbose_name="혈당기록번호",
    )
    alert_type = models.CharField("알림 종류", max_length=20, choices=Type.choices)
    message = models.CharField("알림 내용", max_length=200)
    sent_at = models.DateTimeField("보낸 시각")
    confirmed_at = models.DateTimeField("확인 시각", null=True, blank=True)

    class Meta:
        verbose_name = verbose_name_plural = "알림"
        constraints = [
            models.CheckConstraint(
                condition=Q(
                    alert_type__in=["emergency", "sos", "sos_canceled", "glucose", "no_record", "link_request"]
                ),
                name="alert_type_check",
            ),
        ]

    def __str__(self):
        return f"{self.member_id} {self.alert_type} {self.sent_at:%Y-%m-%d %H:%M}"
