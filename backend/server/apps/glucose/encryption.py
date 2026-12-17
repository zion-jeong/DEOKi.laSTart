"""DB에 저장하는 CGM 토큰의 암호화. 키는 DB와 따로 .env에 보관한다."""

from cryptography.fernet import Fernet, InvalidToken, MultiFernet
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.db import models


def _cipher():
    """첫 번째 키로 암호화하고, 복호화는 모든 키로 시도한다 (키 교체용)."""
    keys = settings.TOKEN_ENCRYPTION_KEYS
    if not keys:
        raise ImproperlyConfigured(".env에 TOKEN_ENCRYPTION_KEYS가 필요합니다.")
    try:
        return MultiFernet([Fernet(key) for key in keys])
    except ValueError:
        # 원래 오류에 키가 드러나지 않도록 연결하지 않는다.
        raise ImproperlyConfigured("TOKEN_ENCRYPTION_KEYS의 형식이 잘못되었습니다.") from None


def encrypt(value):
    return _cipher().encrypt(value.encode()).decode()


def decrypt(value):
    try:
        return _cipher().decrypt(value).decode()
    except InvalidToken:
        raise ImproperlyConfigured(
            "저장된 토큰을 풀 수 없습니다. TOKEN_ENCRYPTION_KEYS가 저장할 때와 같은지 확인하세요."
        ) from None


class EncryptedTextField(models.TextField):
    """저장할 때 암호화하고 읽을 때 푼다. 같은 값도 매번 다르게 암호화되어 검색에는 쓸 수 없다."""

    def get_prep_value(self, value):
        value = super().get_prep_value(value)
        return None if value is None else encrypt(value)

    def from_db_value(self, value, expression, connection):
        return None if value is None else decrypt(value)
