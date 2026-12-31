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
    # 선택. 비밀번호 찾기에 쓸 예정
    email = models.EmailField("이메일", blank=True, default="")
    # 가입 때는 안 받고 건강 정보에서 받는다
    gender = models.CharField("성별", max_length=10, choices=Gender.choices, null=True, blank=True)
    birth_date = models.DateField("생년월일", null=True, blank=True)
    # 사용자만. 119 문자에 넣는 집 주소 (앱이 카카오 우편번호 서비스로 찾는다)
    postcode = models.CharField("우편번호", max_length=5, blank=True, default="")
    address = models.CharField("주소", max_length=200, blank=True, default="")
    address_detail = models.CharField("상세 주소", max_length=100, blank=True, default="")
    # 숫자 6자리, 3분만 유효. 한 번 쓰면 지운다
    link_code = models.CharField("보호자연결코드", max_length=6, unique=True, null=True, blank=True)
    link_code_expires_at = models.DateTimeField("연결코드 만료 시각", null=True, blank=True)
    agreed_at = models.DateTimeField("개인정보 동의", null=True, blank=True)
    health_agreed_at = models.DateTimeField("건강정보 동의", null=True, blank=True)
    date_joined = models.DateTimeField("가입 시각", default=timezone.now)
    is_active = models.BooleanField("사용 가능 여부", default=True)
    is_staff = models.BooleanField("관리자 여부", default=False)

    objects = UserManager()

    USERNAME_FIELD = "username"
    REQUIRED_FIELDS = ["name", "phone"]

    class Meta:
        verbose_name = verbose_name_plural = "회원"
        constraints = [
            models.CheckConstraint(
                condition=Q(role__in=["senior", "guardian"]) | Q(role__isnull=True), name="user_role_check"
            ),
            models.CheckConstraint(
                condition=Q(gender__in=["male", "female"]) | Q(gender__isnull=True), name="user_gender_check"
            ),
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
    # 연결한 뒤 고른다. "나중에 하기"면 비어 있다
    relation = models.CharField("사용자와의 관계", max_length=20, blank=True, default="")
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


class HealthInfo(models.Model):
    """건강 정보. 사용자마다 하나. 성별·나이는 회원 표(gender, birth_date)를 쓴다."""

    class DiabetesType(models.TextChoices):
        TYPE1 = "type1", "1형 당뇨"
        TYPE2 = "type2", "2형 당뇨"
        PRE = "pre", "당뇨병 전단계"
        OTHER = "other", "기타"
        NONE = "none", "해당 없음"

    member = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, primary_key=True, related_name="health",
        verbose_name="회원번호",
    )
    height_cm = models.PositiveSmallIntegerField("키(cm)")
    weight_kg = models.PositiveSmallIntegerField("몸무게(kg)")
    diabetes_type = models.CharField("진단 유형", max_length=10, choices=DiabetesType.choices)
    # 혈당 구간 기준(mg/dL). 기본값은 국제 합의 기준
    very_low = models.PositiveSmallIntegerField("매우 낮음 기준", default=54)
    target_low = models.PositiveSmallIntegerField("목표 아래 기준", default=70)
    target_high = models.PositiveSmallIntegerField("목표 위 기준", default=180)
    very_high = models.PositiveSmallIntegerField("매우 높음 기준", default=250)
    updated_at = models.DateTimeField("바꾼 시각", auto_now=True)

    class Meta:
        verbose_name = verbose_name_plural = "건강 정보"
        constraints = [
            models.CheckConstraint(
                condition=Q(diabetes_type__in=["type1", "type2", "pre", "other", "none"]), name="health_type_check"
            ),
            models.CheckConstraint(
                condition=Q(very_low__lt=models.F("target_low"))
                & Q(target_low__lt=models.F("target_high"))
                & Q(target_high__lt=models.F("very_high")),
                name="health_range_order_check",
            ),
        ]

    def __str__(self):
        return f"{self.member_id} 건강 정보"


class AlertSetting(models.Model):
    """내 알림 설정. 회원마다 하나. 일정·측정 알림은 사용자(덕이가 알려 주는 알림)만 쓴다."""

    member = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, primary_key=True, related_name="alert_setting",
        verbose_name="회원번호",
    )
    mute = models.BooleanField("무음", default=False)
    volume = models.PositiveSmallIntegerField("소리 크기(0 작게~2 크게)", default=1)
    night_off = models.BooleanField("밤에 끄기", default=False)
    schedule_alarm = models.BooleanField("식사·복약 알림", default=True)
    measure_alarm = models.BooleanField("혈당 측정 알림", default=False)

    class Meta:
        verbose_name = verbose_name_plural = "알림 설정"
        constraints = [models.CheckConstraint(condition=Q(volume__lte=2), name="alert_setting_volume_check")]

    def __str__(self):
        return f"{self.member_id} 알림 설정"


class CareAlertSetting(models.Model):
    """보호자가 돌보는 분에 대해 받을 알림. 보호자 연결마다 하나."""

    link = models.OneToOneField(
        Guardianship, on_delete=models.CASCADE, primary_key=True, related_name="alert_setting",
        verbose_name="보호자연결번호",
    )
    glucose_alert = models.BooleanField("혈당 경고", default=True)
    hospital_alert = models.BooleanField("내원 알림", default=True)
    missed_alert = models.BooleanField("식사·복약 놓침 알림", default=True)

    class Meta:
        verbose_name = verbose_name_plural = "보호자 알림 설정"

    def __str__(self):
        return f"{self.link_id} 보호자 알림 설정"
