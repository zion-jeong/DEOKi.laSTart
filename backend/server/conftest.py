import pytest
from cryptography.fernet import Fernet


@pytest.fixture(autouse=True)
def token_encryption_keys(settings):
    """테스트는 .env의 실제 키 대신 매번 새로 만든 키를 쓴다."""
    settings.TOKEN_ENCRYPTION_KEYS = [Fernet.generate_key().decode()]
