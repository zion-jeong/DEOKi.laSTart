from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """첫 migrate 이후에는 사용자 모델 교체가 어려워 처음부터 별도 모델로 둔다."""

    class Role(models.TextChoices):
        SENIOR = "senior", "당사자"
        GUARDIAN = "guardian", "보호자"
        CARE_WORKER = "care_worker", "요양보호사"

    # 관리자 계정은 역할이 없을 수 있다.
    role = models.CharField("역할", max_length=20, choices=Role.choices, blank=True)
    # 앱 회원가입에서 받는 정보. 관리자 계정은 비어 있을 수 있다.
    name = models.CharField("이름", max_length=50, blank=True)
    birth_date = models.DateField("생년월일", null=True, blank=True)
    phone = models.CharField("휴대폰 번호(숫자만)", max_length=11, blank=True)

    @property
    def display_name(self):
        """앱에 보여줄 이름. 관리자 화면에서 만든 계정은 성·이름 칸만 있을 수 있다."""
        return self.name or f"{self.last_name}{self.first_name}" or self.username

    @property
    def is_caregiver(self):
        return self.role in {self.Role.GUARDIAN, self.Role.CARE_WORKER}


class LinkCode(models.Model):
    """당사자가 보호자에게 알려 주는 6자리 연결 코드. 당사자마다 하나, 새로 받으면 바뀐다."""

    senior = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="link_code", verbose_name="당사자"
    )
    code = models.CharField("코드", max_length=6, unique=True)
    expires_at = models.DateTimeField("만료 시각")

    class Meta:
        verbose_name = verbose_name_plural = "보호자 연결 코드"

    def __str__(self):
        return f"{self.senior} {self.code}"


class Guardianship(models.Model):
    """보호자·요양보호사와 당사자의 연결. 보호자는 당사자 한 명, 당사자는 보호자 최대 2명."""

    MAX_PER_SENIOR = 2

    senior = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="guardianships", verbose_name="당사자"
    )
    guardian = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="guardianship", verbose_name="보호자"
    )
    created_at = models.DateTimeField("연결 시각", auto_now_add=True)

    class Meta:
        verbose_name = verbose_name_plural = "보호자 연결"

    def __str__(self):
        return f"{self.guardian} → {self.senior}"
