import secrets

from .models import User

LINK_CODE_LENGTH = 10


def new_link_code():
    """보호자연결코드: 숫자 10자리. 가입할 때 만들고 만료 없음. 사용자가 재발급하면 새로 만든다."""
    while True:
        code = "".join(secrets.choice("0123456789") for _ in range(LINK_CODE_LENGTH))
        if not User.objects.filter(link_code=code).exists():
            return code
