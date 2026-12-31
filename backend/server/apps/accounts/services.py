import secrets
from datetime import timedelta

from django.utils import timezone

from .models import User

LINK_CODE_LENGTH = 6
LINK_CODE_LIFETIME = timedelta(minutes=3)


def new_link_code():
    """보호자연결코드: 숫자 6자리. 3분만 쓰고, 보호자가 한 번 쓰면 지운다."""
    while True:
        code = "".join(secrets.choice("0123456789") for _ in range(LINK_CODE_LENGTH))
        if not User.objects.filter(link_code=code).exists():
            return code


def issue_link_code(user):
    """새 코드를 만들어 저장한다. 이전 코드는 바로 못 쓴다."""
    user.link_code = new_link_code()
    user.link_code_expires_at = timezone.now() + LINK_CODE_LIFETIME
    user.save(update_fields=["link_code", "link_code_expires_at"])
