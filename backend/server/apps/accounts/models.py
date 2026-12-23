"""회원·보호자 연결. 표·칸 이름은 docs/TABLE_SPEC.md(테이블명세서)를 따른다."""

from django.conf import settings
from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.db import connection, models
from django.db.models import Q
from django.utils import timezone


class UserManager(BaseUserManager):
    use_in_migrations = True

    def create_user(self, username, password=None, **fields):
        user = self.model(username=username, **fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, username, password=None, **fields):
        """관리자 계정(manage.py createsuperuser). 역할은 비운다."""
        fields.update(role=None, is_staff=True)
        return self.create_user(username, password, **fields)


class User(AbstractBaseUser):
    """회원 accounts_user. 사용자(senior)·보호자(guardian)와 관리자(역할 없음)."""

    class Role(models.TextChoices):
        SENIOR = "senior", "사용자"
        GUARDIAN = "guardian", "보호자"

    class Gender(models.TextChoices):
        MALE = "male", "남"
        FEMALE = "female", "여"

    # 회원번호 앞글자와 번호를 뽑는 DB 시퀀스 (마이그레이션 0001에서 만든다)
    MEMBER_NO = {Role.SENIOR: ("U", "user_no_seq"), Role.GUARDIAN: ("G", "guardian_no_seq"), None: ("A", "admin_no_seq")}

    member_id = models.CharField("회원번호", max_length=10, primary_key=True, editable=False)
    username = models.CharField("아이디", max_length=20, unique=True)
    role = models.CharField("역할", max_length=20, choices=Role.choices, null=True, blank=True)
    name = models.CharField("이름", max_length=20)
    phone = models.CharField("휴대폰", max_length=11)
    gender = models.CharField("성별", max_length=10, choices=Gender.choices)
    birth_date = models.DateField("생년월일", null=True, blank=True)
    birth_year = models.SmallIntegerField("출생연도", null=True, blank=True)
    link_code = models.CharField("보호자연결코드", max_length=10, unique=True, null=True, blank=True)
    agreed_at = models.DateTimeField("개인정보 동의", null=True, blank=True)
    health_agreed_at = models.DateTimeField("건강정보 동의", null=True, blank=True)
    date_joined = models.DateTimeField("가입 시각", default=timezone.now)
    is_active = models.BooleanField("사용 가능 여부", default=True)
    is_staff = models.BooleanField("관리자 여부", default=False)

    objects = UserManager()

    USERNAME_FIELD = "username"
    REQUIRED_FIELDS = ["name", "phone", "gender"]

    class Meta:
        verbose_name = verbose_name_plural = "회원"
        constraints = [
            models.CheckConstraint(
                condition=Q(role__in=["senior", "guardian"]) | Q(role__isnull=True), name="user_role_check"
            ),
            models.CheckConstraint(condition=Q(gender__in=["male", "female"]), name="user_gender_check"),
        ]

    def __str__(self):
        return f"{self.member_id} {self.name}"

    def save(self, *args, **kwargs):
        if not self.member_id:
            self.member_id = next_member_id(self.role)
        super().save(*args, **kwargs)

    @property
    def display_name(self):
        return self.name or self.username

    @property
    def is_senior(self):
        return self.role == self.Role.SENIOR

    @property
    def is_guardian(self):
        return self.role == self.Role.GUARDIAN

    # 관리자 화면 권한: 관리자(is_staff)는 모든 권한. Django 권한 표는 쓰지 않는다.
    def has_perm(self, perm, obj=None):
        return self.is_active and self.is_staff

    def has_module_perms(self, app_label):
        return self.is_active and self.is_staff


def next_member_id(role):
    """U0001처럼 역할 앞글자 + 4자리 번호. 번호는 DB 시퀀스라 동시에 가입해도 겹치지 않는다."""
    prefix, sequence = User.MEMBER_NO[role or None]
    with connection.cursor() as cursor:
        cursor.execute("SELECT nextval(%s)", [sequence])
        number = cursor.fetchone()[0]
    return f"{prefix}{number:04d}"


class Guardianship(models.Model):
    """보호자 연결 accounts_guardianship. 사용자당 주보호자 1 + 일반보호자 2, 보호자당 사용자 5까지."""

    class Level(models.TextChoices):
        PRIMARY = "primary", "주보호자"
        GENERAL = "general", "일반보호자"

    MAX_GUARDIANS_PER_SENIOR = 3
    MAX_SENIORS_PER_GUARDIAN = 5

    link_id = models.BigAutoField("보호자연결번호", primary_key=True)
    senior = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="guardian_links", verbose_name="사용자"
    )
    guardian = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="senior_links", verbose_name="보호자"
    )
    relation = models.CharField("사용자와의 관계", max_length=20)
    level = models.CharField("보호자 구분", max_length=10, choices=Level.choices, null=True, blank=True)
    approved = models.BooleanField("승인 여부", default=False)
    linked_at = models.DateTimeField("연결 시각", null=True, blank=True)

    class Meta:
        verbose_name = verbose_name_plural = "보호자 연결"
        constraints = [
            models.UniqueConstraint(fields=["senior", "guardian"], name="guardianship_senior_guardian_uniq"),
            models.UniqueConstraint(
                fields=["senior"], condition=Q(level="primary"), name="guardianship_primary_idx"
            ),
            models.CheckConstraint(
                condition=Q(level__in=["primary", "general"]) | Q(level__isnull=True), name="guardianship_level_check"
            ),
        ]

    def __str__(self):
        return f"{self.guardian_id} → {self.senior_id}"
