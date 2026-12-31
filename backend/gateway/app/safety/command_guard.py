"""장비로 가는 명령 검증 (허용 명령 · 값 범위 · 장비 상태). 명령을 만들거나 DB에 쓰지 않는다.

기준: contracts/schemas/commands/robot_command.schema.json. 바꾸면 이 파일과 서버 apps/commands를 같이 고친다
(backend/gateway/tests/test_command_guard.py가 스키마와 같은지 검사한다).
통과한 명령만 gateway/app/commands가 AI BOX로 보낸다. AI BOX safety_supervisor · 로봇 safety_stop이 다시 검증한다.
"""

# 명령 → {값 이름: (최소, 최대)}
ALLOWED = {
    "set_volume": {"volume": (0, 100)},
    "reconnect": {},
}
# 로봇이 연결돼 있어야 하는 명령 (다시 연결은 끊겼을 때 쓰므로 AI BOX만 켜져 있으면 된다)
NEEDS_ROBOT = frozenset({"set_volume"})


class Rejected(Exception):
    """보내면 안 되는 명령. 이유를 담는다."""


def check(command, device):
    """command: {command_type, params, ...}, device: {aibox_online, robot_connected}. 안 되면 Rejected."""
    command_type = command.get("command_type")
    if command_type not in ALLOWED:
        raise Rejected(f"허용하지 않는 명령: {command_type!r}")
    rules = ALLOWED[command_type]
    params = command.get("params")
    if not isinstance(params, dict) or set(params) != set(rules):
        raise Rejected(f"{command_type} 값이 맞지 않음: {params!r}")
    for name, (low, high) in rules.items():
        value = params[name]
        # bool은 int의 하위 형식이라 따로 막는다
        if type(value) is not int or not low <= value <= high:
            raise Rejected(f"{name}은 {low}~{high} 정수여야 함: {value!r}")
    if device.get("aibox_online") is not True:
        raise Rejected("AI BOX가 연결되어 있지 않음")
    if command_type in NEEDS_ROBOT and device.get("robot_connected") is not True:
        raise Rejected("로봇이 연결되어 있지 않음")
