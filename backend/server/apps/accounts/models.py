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
