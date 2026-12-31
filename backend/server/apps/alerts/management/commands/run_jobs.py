"""정해진 시각에 할 일을 1분마다 돌린다 (infra/compose.yaml의 worker 컨테이너).

- 위급 · 응급 119 푸시 다시 보내기 (확인 · 취소 · 처리 완료 전까지)
- 센서 교체 알림
"""

import logging
import time

from django.core.management.base import BaseCommand

from apps.alerts.push import resend_due
from apps.glucose.reminders import send_due

logger = logging.getLogger(__name__)
INTERVAL_SECONDS = 60


class Command(BaseCommand):
    help = "푸시 다시 보내기와 센서 교체 알림을 1분마다 돌린다"

    def add_arguments(self, parser):
        parser.add_argument("--once", action="store_true", help="한 번만 돌리고 끝낸다")

    def handle(self, *args, once=False, **options):
        while True:
            started = time.monotonic()
            for job in (resend_due, send_due):
                try:
                    job()
                except Exception:  # 한 작업이 실패해도 다음 작업과 다음 회차는 돈다
                    logger.exception("%s 실패", job.__name__)
            if once:
                return
            time.sleep(max(INTERVAL_SECONDS - (time.monotonic() - started), 1))
