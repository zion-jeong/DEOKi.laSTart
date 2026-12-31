"""일정 schedules_schedule · 일정 완료 schedules_scheduledone."""

from django.conf import settings
from django.db import models
from django.db.models import Q


class Schedule(models.Model):
    """사용자의 할 일. 반복 일정은 한 줄로 두고, 날짜별로 펼치는 건 API가 한다."""

    class Kind(models.TextChoices):
        GLUCOSE = "glucose", "혈당 측정"
        MEAL = "meal", "식사"
        MEDICINE = "medicine", "복약"
        HOSPITAL = "hospital", "내원"
        EXERCISE = "exercise", "운동"
        WALK = "walk", "산책"
        OTHER = "other", "기타"

    class Repeat(models.TextChoices):
        NONE = "none", "한 번"
        DAILY = "daily", "매일"
        WEEKLY = "weekly", "매주"

    schedule_id = models.BigAutoField("일정번호", primary_key=True)
    member = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="schedules", verbose_name="회원번호"
    )
    kind = models.CharField("종류", max_length=20, choices=Kind.choices)
    title = models.CharField("제목", max_length=50)
    memo = models.CharField("메모", max_length=200, blank=True, default="")
    date = models.DateField("날짜(반복이면 시작 날)")
    time = models.TimeField("시각")
    repeat = models.CharField("반복", max_length=10, choices=Repeat.choices, default=Repeat.NONE)
    weekdays = models.JSONField("반복 요일(0 일~6 토)", default=list, blank=True)
    # 반복 일정을 지우면 지난 완료 기록을 남기려고 줄은 두고 어제로 끝낸다
    end_date = models.DateField("반복 끝 날", null=True, blank=True)
    created_at = models.DateTimeField("만든 시각", auto_now_add=True)

    class Meta:
        verbose_name = verbose_name_plural = "일정"
        constraints = [
            models.CheckConstraint(
                condition=Q(kind__in=["glucose", "meal", "medicine", "hospital", "exercise", "walk", "other"]),
                name="schedule_kind_check",
            ),
            models.CheckConstraint(condition=Q(repeat__in=["none", "daily", "weekly"]), name="schedule_repeat_check"),
        ]
        indexes = [models.Index(fields=["member", "date"], name="schedule_member_date_idx")]

    def __str__(self):
        return f"{self.member_id} {self.title} {self.time:%H:%M}"


class ScheduleDone(models.Model):
    """그 날 일정을 했다는 표시. 일정·날짜마다 한 줄, 되돌리면 지운다."""

    done_id = models.BigAutoField("완료번호", primary_key=True)
    schedule = models.ForeignKey(
        Schedule, on_delete=models.CASCADE, related_name="done_records", verbose_name="일정번호"
    )
    done_on = models.DateField("한 날")
    done_at = models.DateTimeField("표시한 시각", auto_now_add=True)

    class Meta:
        verbose_name = verbose_name_plural = "일정 완료"
        constraints = [models.UniqueConstraint(fields=["schedule", "done_on"], name="schedule_done_uniq")]

    def __str__(self):
        return f"{self.schedule_id} {self.done_on}"
