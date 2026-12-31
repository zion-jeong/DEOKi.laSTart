"""command_guard 검증 규칙과 contracts 스키마가 같은지, 잘못된 명령을 막는지."""

import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "backend" / "gateway"))

from app.safety.command_guard import ALLOWED, Rejected, check  # noqa: E402

SCHEMA = json.loads((ROOT / "contracts/schemas/commands/robot_command.schema.json").read_text(encoding="utf-8"))
ONLINE = {"aibox_online": True, "robot_connected": True}


def test_same_commands_and_ranges_as_schema():
    assert set(SCHEMA["properties"]["command_type"]["enum"]) == set(ALLOWED)
    for rule in SCHEMA["allOf"]:
        name = rule["if"]["properties"]["command_type"]["const"]
        params = rule["then"]["properties"]["params"].get("properties", {})
        ranges = {key: (spec["minimum"], spec["maximum"]) for key, spec in params.items()}
        assert ranges == ALLOWED[name], name


@pytest.mark.parametrize(
    "command",
    [
        {"command_type": "set_volume", "params": {"volume": 0}},
        {"command_type": "set_volume", "params": {"volume": 100}},
        {"command_type": "reconnect", "params": {}},
    ],
)
def test_allows(command):
    check(command, ONLINE)


@pytest.mark.parametrize(
    "command",
    [
        {"command_type": "move", "params": {}},
        {"command_type": "set_volume", "params": {"volume": 101}},
        {"command_type": "set_volume", "params": {"volume": -1}},
        {"command_type": "set_volume", "params": {"volume": True}},
        {"command_type": "set_volume", "params": {"volume": "50"}},
        {"command_type": "set_volume", "params": {}},
        {"command_type": "set_volume", "params": {"volume": 50, "speed": 1}},
        {"command_type": "reconnect", "params": {"x": 1}},
        {"command_type": "reconnect"},
        {},
    ],
)
def test_rejects_bad_command(command):
    with pytest.raises(Rejected):
        check(command, ONLINE)


def test_rejects_when_device_is_offline():
    volume = {"command_type": "set_volume", "params": {"volume": 50}}
    with pytest.raises(Rejected):
        check(volume, {"aibox_online": False, "robot_connected": True})
    with pytest.raises(Rejected):
        check(volume, {"aibox_online": True, "robot_connected": False})
    with pytest.raises(Rejected):
        check({"command_type": "reconnect", "params": {}}, {})
    # 다시 연결은 로봇이 끊겨 있어도 AI BOX만 켜져 있으면 된다
    check({"command_type": "reconnect", "params": {}}, {"aibox_online": True, "robot_connected": False})
