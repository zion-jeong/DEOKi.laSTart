"""덕이 로봇 devices_robot. 실제 로봇 명령은 여기서 보내지 않는다 (commands → gateway command_guard)."""

from django.conf import settings
from django.db import models
from django.db.models import Q


class Robot(models.Model):
    """로봇마다 한 줄. 출고 때 기기 코드로 넣고, 사용자가 앱에서 기기 코드를 입력하면 회원과 연결된다."""

    robot_id = models.BigAutoField("로봇번호", primary_key=True)
    device_code = models.CharField("기기 코드", max_length=6, unique=True)
    # 탈퇴하면 로봇은 지우지 않고 연결만 푼다.
    member = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="robot",
        verbose_name="회원번호",
    )
    volume = models.PositiveSmallIntegerField("소리 크기(0~100)", default=60)
    battery = models.PositiveSmallIntegerField("배터리(%)", null=True, blank=True)
    connected = models.BooleanField("연결 여부", default=False)
    last_seen_at = models.DateTimeField("마지막 신호 시각", null=True, blank=True)
    registered_at = models.DateTimeField("등록 시각", null=True, blank=True)

    class Meta:
        verbose_name = verbose_name_plural = "덕이 로봇"
        constraints = [
            models.CheckConstraint(condition=Q(volume__lte=100), name="robot_volume_check"),
            models.CheckConstraint(condition=Q(battery__lte=100) | Q(battery__isnull=True), name="robot_battery_check"),
        ]

    def __str__(self):
        return f"{self.device_code} {self.member_id or '미등록'}"
