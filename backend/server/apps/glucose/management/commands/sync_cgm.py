"""연동된 모든 사용자의 혈당 측정기 기록을 받아 저장한다. 배포 서버에서 5분마다 자동 실행 (infra/README.md).

시연: 덱스콤 샌드박스. 케어센스 에어를 붙이면 여기서 그 연동도 함께 돈다.
"""

from django.core.management.base import BaseCommand, CommandError

from apps.glucose.models import CgmConnection
from apps.glucose.services import SOURCE, dexcom_client, sync_dexcom
from integrations.cgm.dexcom_sandbox.client import DexcomError


class Command(BaseCommand):
    help = "연동된 모든 사용자의 혈당 측정기 기록을 받아 저장합니다."

    def add_arguments(self, parser):
        parser.add_argument("--days", type=int, default=1, help="받아올 기간(1~30일, 기본 1일)")

    def handle(self, *args, days, **options):
        if not 1 <= days <= 30:
            raise CommandError("--days는 1~30 사이여야 합니다.")
        connections = list(CgmConnection.objects.filter(source=SOURCE).select_related("user"))
        if not connections:
            # 자동 실행 때 오류로 남지 않게 조용히 끝낸다.
            self.stdout.write("연동된 계정이 없습니다.")
            return

        failed = 0
        with dexcom_client() as client:
            for connection in connections:
                # 한 사람의 실패가 다른 사람의 동기화를 막지 않게 한다.
                try:
                    created = sync_dexcom(connection, client, days=days)
                except DexcomError as exc:
                    failed += 1
                    self.stderr.write(f"{connection.user}: {exc}")
                else:
                    self.stdout.write(f"{connection.user}: 새 혈당 기록 {created}건 저장")
        if failed:
            raise CommandError(f"{failed}명 동기화 실패")
