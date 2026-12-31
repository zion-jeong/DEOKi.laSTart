import pytest
from cryptography.fernet import Fernet

from apps.accounts.models import UserManager


@pytest.fixture(autouse=True)
def token_encryption_keys(settings):
    """테스트는 .env의 실제 키 대신 매번 새로 만든 키를 쓴다."""
    settings.TOKEN_ENCRYPTION_KEYS = [Fernet.generate_key().decode()]


@pytest.fixture(autouse=True)
def no_real_sms(settings):
    """.env에 솔라피 키가 있어도 테스트는 문자를 보내지 않는다. 보내는 테스트는 설정과 클라이언트를 직접 바꾼다."""
    settings.SOLAPI_API_KEY = settings.SOLAPI_API_SECRET = ""
    settings.SMS_FROM = settings.SMS_EMERGENCY_TO = ""
    settings.VAPID_PUBLIC_KEY = settings.VAPID_PRIVATE_KEY = settings.VAPID_SUBJECT = ""


@pytest.fixture(autouse=True)
def member_defaults(monkeypatch):
    """테스트에서 회원을 만들 때 성별(NOT NULL·값 제한)을 매번 쓰지 않도록 기본값을 넣는다. 테스트 전용."""
    create_user = UserManager.create_user

    def with_defaults(self, username, password=None, **fields):
        fields.setdefault("gender", "male")
        fields.setdefault("name", username)
        return create_user(self, username, password, **fields)

    monkeypatch.setattr(UserManager, "create_user", with_defaults)


@pytest.fixture
def admin_user(django_user_model):
    """pytest-django admin_client가 쓰는 관리자 계정 (회원 표 필수값을 채워 만든다)."""
    return django_user_model.objects.create_superuser("admin", password="password", phone="01000000000")


@pytest.fixture
def fresh_member_numbers(db):
    """회원번호 시퀀스는 테스트가 끝나도 되돌아가지 않으므로, 번호를 확인하는 테스트는 1부터 다시 시작한다."""
    from django.db import connection

    with connection.cursor() as cursor:
        for name in ("user_no_seq", "guardian_no_seq", "admin_no_seq"):
            cursor.execute(f"ALTER SEQUENCE {name} RESTART WITH 1")
