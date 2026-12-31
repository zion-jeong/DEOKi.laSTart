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
        SOS = "sos", "응급 119"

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
    # 사용자 본인 또는 보호자 (보호자가 대신 취소할 수 있다)
    canceled_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+",
        verbose_name="취소한 회원",
    )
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


class EventLog(models.Model):
    """응급 처리 기록. 보호자가 119 신고를 누름 · 취소 · 처리 완료. 알림 logs와 신고 상황 화면에 보인다."""

    class Kind(models.TextChoices):
        CONFIRMED = "confirmed", "확인"
        REPORTED_119 = "reported_119", "119 신고"
        CANCELED = "canceled", "취소"
        DONE = "done", "처리 완료"

    log_id = models.BigAutoField("처리기록번호", primary_key=True)
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name="logs", verbose_name="이상징후번호")
    kind = models.CharField("종류", max_length=20, choices=Kind.choices)
    member = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+",
        verbose_name="한 회원",
    )
    # 탈퇴해도 누가 했는지 보이게 이름을 남긴다
    name = models.CharField("한 사람 이름", max_length=20)
    by_user = models.BooleanField("사용자 본인이 함", default=False)
    at = models.DateTimeField("시각", auto_now_add=True)

    class Meta:
        verbose_name = verbose_name_plural = "응급 처리 기록"
        ordering = ["at", "log_id"]
        constraints = [
            models.CheckConstraint(
                condition=Q(kind__in=["confirmed", "reported_119", "canceled", "done"]), name="event_log_kind_check"
            ),
            # 취소와 처리 완료는 사건마다 한 번
            models.UniqueConstraint(
                fields=["event", "kind"], condition=Q(kind__in=["canceled", "done"]), name="event_log_once"
            ),
        ]

    def __str__(self):
        return f"{self.event_id} {self.kind} {self.name}"


class EmergencySms(models.Model):
    """119 문자 기록. 사건마다 신고 1통·취소 1통까지. 받는 번호와 문자 전문은 저장하지 않는다.

    주소는 신고 상황 화면(주보호자만)에 보여 주려고 보낸 그대로 남긴다. 탈퇴하면 사건과 함께 지워진다.
    """

    class Kind(models.TextChoices):
        REPORT = "report", "신고"
        CANCEL = "cancel", "취소"

    class Status(models.TextChoices):
        PENDING = "pending", "보내는 중"
        SENT = "sent", "보냄"
        FAILED = "failed", "실패"
        SKIPPED = "skipped", "설정이 없어 안 보냄"

    sms_id = models.BigAutoField("문자번호", primary_key=True)
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name="emergency_sms", verbose_name="이상징후번호")
    sms_kind = models.CharField("문자 종류", max_length=10, choices=Kind.choices)
    status = models.CharField("결과", max_length=10, choices=Status.choices)
    detail = models.CharField("결과 내용", max_length=200, blank=True, default="")
    address = models.CharField("보낸 주소", max_length=300, blank=True, default="")
    sent_at = models.DateTimeField("처리 시각", auto_now_add=True)

    class Meta:
        verbose_name = verbose_name_plural = "119 문자 기록"
        constraints = [
            models.UniqueConstraint(fields=["event", "sms_kind"], name="emergency_sms_uniq"),
            models.CheckConstraint(condition=Q(sms_kind__in=["report", "cancel"]), name="emergency_sms_kind_check"),
            models.CheckConstraint(
                condition=Q(status__in=["pending", "sent", "failed", "skipped"]), name="emergency_sms_status_check"
            ),
        ]

    def __str__(self):
        return f"{self.event_id} {self.sms_kind} {self.status}"
