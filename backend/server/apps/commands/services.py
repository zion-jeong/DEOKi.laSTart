"""앱 요청을 명령으로 만들어 이력에 남긴다 (역할: docs/ARCHITECTURE.md "명령 처리 역할 분리").

권한 확인은 부르는 쪽(로봇 API)이 한다. 장비 검증은 하지 않는다(게이트웨이 command_guard.py가 한다).
게이트웨이로 보내는 부분은 아직 없어 명령은 queued로 남는다. 실제 장비 명령 발행은 사람 승인 뒤에 켠다.
"""

from .models import RobotCommand


def request_command(robot, user, command_type, params):
    """명령 한 줄을 만든다 → 명령. 형식은 contracts 로봇 명령 스키마를 따른다."""
    return RobotCommand.objects.create(robot=robot, requested_by=user, command_type=command_type, params=params)
