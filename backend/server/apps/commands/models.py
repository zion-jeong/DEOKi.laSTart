"""장비 명령 이력 commands_robotcommand. 형식 기준: contracts/schemas/commands/robot_command.schema.json"""

from django.conf import settings
from django.db import models
from django.db.models import Q


class RobotCommand(models.Model):
    class Type(models.TextChoices):
        SET_VOLUME = "set_volume", "소리 크기"
        RECONNECT = "reconnect", "다시 연결"

    class Status(models.TextChoices):
        QUEUED = "queued", "보내기 전"
        SENT = "sent", "보냄"
        DONE = "done", "로봇이 마침"
        REJECTED = "rejected", "검증에서 막힘"
        FAILED = "failed", "실패"

    command_id = models.BigAutoField("명령번호", primary_key=True)
    robot = models.ForeignKey("devices.Robot", on_delete=models.CASCADE, related_name="commands", verbose_name="로봇번호")
    # 탈퇴해도 이력은 남긴다
    requested_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+", verbose_name="요청한 회원"
    )
    command_type = models.CharField("명령", max_length=20, choices=Type.choices)
    params = models.JSONField("값", default=dict)
    status = models.CharField("상태", max_length=10, choices=Status.choices, default=Status.QUEUED)
    detail = models.CharField("결과 내용", max_length=200, blank=True, default="")
    created_at = models.DateTimeField("요청 시각", auto_now_add=True)
    updated_at = models.DateTimeField("바뀐 시각", auto_now=True)

    class Meta:
        verbose_name = verbose_name_plural = "로봇 명령"
        constraints = [
            models.CheckConstraint(condition=Q(command_type__in=["set_volume", "reconnect"]), name="robot_command_type_check"),
            models.CheckConstraint(
                condition=Q(status__in=["queued", "sent", "done", "rejected", "failed"]), name="robot_command_status_check"
            ),
        ]

    def __str__(self):
        return f"{self.command_id} {self.command_type} {self.status}"
