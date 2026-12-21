import secrets
from datetime import timedelta

from django.utils import timezone

from .models import LinkCode

LINK_CODE_LIFETIME = timedelta(hours=24)


def new_link_code(senior):
    """당사자의 연결 코드를 새 6자리로 바꾼다. 다른 사람이 쓰는 코드와 겹치지 않게 고른다."""
    while True:
        code = f"{secrets.randbelow(1_000_000):06d}"
        if not LinkCode.objects.filter(code=code).exclude(senior=senior).exists():
            break
    link_code, _ = LinkCode.objects.update_or_create(
        senior=senior, defaults={"code": code, "expires_at": timezone.now() + LINK_CODE_LIFETIME}
    )
    return link_code


def current_link_code(senior):
    """아직 쓸 수 있는 코드가 있으면 그대로, 없거나 지났으면 새로 만든다."""
    link_code = LinkCode.objects.filter(senior=senior, expires_at__gt=timezone.now()).first()
    return link_code or new_link_code(senior)
