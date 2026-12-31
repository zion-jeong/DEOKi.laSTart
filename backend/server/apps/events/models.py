"""이상징후 이벤트 events_event. 표·칸 이름은 docs/TABLE_SPEC.md를 따른다.

로봇(AI BOX)이 감지한 이상징후와 사용자가 보낸 SOS를 저장한다. 원본 영상·음성은 저장하지 않는다.
저장·전송 기능은 6단계에서 만든다.
"""

from django.conf import settings
from django.db import models
from django.db.models import Q


class Event(models.Model):
    class Type(models.TextChoices):
        FALL = "fall", "낙상"
        INACTIVITY = "inactivity", "오래 안 움직임"
        SOS = "sos", "SOS"

    class Result(models.TextChoices):
        NORMAL = "normal", "괜찮음"
        NEED_HELP = "need_help", "도움 필요"
        NO_RESPONSE = "no_response", "응답 없음"

    event_id = models.BigAutoField("이상징후번호", primary_key=True)
    member = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="events", verbose_name="회원번호"
    )
    event_type = models.CharField("이상징후 종류", max_length=20, choices=Type.choices)
    occurred_at = models.DateTimeField("발생 시각")
    location = models.CharField("발생 장소", max_length=50, null=True, blank=True)
    result = models.CharField("확인 결과", max_length=20, choices=Result.choices, null=True, blank=True)
    summary = models.CharField("상황 요약", max_length=200, null=True, blank=True)
    canceled_at = models.DateTimeField("취소 시각", null=True, blank=True)
    event_saved_at = models.DateTimeField("저장 시각", auto_now_add=True)

    class Meta:
        verbose_name = verbose_name_plural = "이상징후 이벤트"
        constraints = [
            models.CheckConstraint(
                condition=Q(event_type__in=["fall", "inactivity", "sos"]), name="event_type_check"
            ),
            models.CheckConstraint(
                condition=Q(result__in=["normal", "need_help", "no_response"]) | Q(result__isnull=True),
                name="event_result_check",
            ),
        ]

    def __str__(self):
        return f"{self.member_id} {self.event_type} {self.occurred_at:%Y-%m-%d %H:%M}"


class EmergencySms(models.Model):
    """119 문자 기록. 사건마다 신고 1통·취소 1통까지. 받는 번호와 문자 내용은 저장하지 않는다."""

    class Kind(models.TextChoices):
        REPORT = "report", "신고"
        CANCEL = "cancel", "취소"

    class Status(models.TextChoices):
        SENT = "sent", "보냄"
        FAILED = "failed", "실패"
        SKIPPED = "skipped", "설정이 없어 안 보냄"

    sms_id = models.BigAutoField("문자번호", primary_key=True)
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name="emergency_sms", verbose_name="이상징후번호")
    sms_kind = models.CharField("문자 종류", max_length=10, choices=Kind.choices)
    status = models.CharField("결과", max_length=10, choices=Status.choices)
    detail = models.CharField("결과 내용", max_length=200, blank=True, default="")
    sent_at = models.DateTimeField("처리 시각", auto_now_add=True)

    class Meta:
        verbose_name = verbose_name_plural = "119 문자 기록"
        constraints = [
            models.UniqueConstraint(fields=["event", "sms_kind"], name="emergency_sms_uniq"),
            models.CheckConstraint(condition=Q(sms_kind__in=["report", "cancel"]), name="emergency_sms_kind_check"),
            models.CheckConstraint(
                condition=Q(status__in=["sent", "failed", "skipped"]), name="emergency_sms_status_check"
            ),
        ]

    def __str__(self):
        return f"{self.event_id} {self.sms_kind} {self.status}"
