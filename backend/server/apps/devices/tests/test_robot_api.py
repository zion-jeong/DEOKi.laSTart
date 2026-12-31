"""덕이 로봇 상태 · 등록 · 명령(이력만), 덕이 일지."""

from datetime import timedelta

import pytest
from django.core.cache import cache
from django.test import Client
from django.urls import reverse
from django.utils import timezone

from apps.accounts.models import Guardianship
from apps.commands.models import RobotCommand
from apps.devices.models import JournalEntry, Robot

pytestmark = pytest.mark.django_db
ROBOT = reverse("robot")
RECONNECT = reverse("robot-reconnect")


@pytest.fixture(autouse=True)
def clear_failures():
    cache.clear()


def logged_in(user):
    client = Client()
    client.force_login(user)
    return client


def send(client, method, path, body):
    return getattr(client, method)(path, body, content_type="application/json")


@pytest.fixture
def senior(django_user_model):
    return django_user_model.objects.create_user("senior", password="x", role="senior")


@pytest.fixture
def links(senior, django_user_model):
    rows = []
    for name, level in (("main", "primary"), ("sub", "general")):
        guardian = django_user_model.objects.create_user(name, password="x", role="guardian")
        rows.append(Guardianship.objects.create(senior=senior, guardian=guardian, level=level, approved=True))
    return rows


@pytest.fixture
def robot():
    return Robot.objects.create(device_code="123456")


def test_no_robot_is_null(senior):
    response = logged_in(senior).get(ROBOT)
    assert response.status_code == 200 and response.json() is None


def test_register_robot(senior, robot):
    client = logged_in(senior)
    response = send(client, "post", ROBOT, {"code": "123456"})
    assert response.status_code == 201
    # 게이트웨이가 알려 주기 전에는 연결 안 됨 (가짜 "연결됨"을 만들지 않는다)
    assert response.json() == {"connected": False, "battery": None, "volume": 60}
    robot.refresh_from_db()
    assert robot.member == senior and robot.registered_at
    assert send(client, "post", ROBOT, {"code": "123456"}).status_code == 400


def test_robot_of_someone_else_cannot_be_taken(senior, robot, django_user_model):
    robot.member = django_user_model.objects.create_user("other", password="x", role="senior")
    robot.save()
    assert send(logged_in(senior), "post", ROBOT, {"code": "123456"}).status_code == 400


def test_wrong_code_is_limited(senior, robot):
    client = logged_in(senior)
    for _ in range(5):
        assert send(client, "post", ROBOT, {"code": "000000"}).status_code == 400
    assert send(client, "post", ROBOT, {"code": "123456"}).status_code == 429


def test_only_senior(links, robot):
    assert Client().get(ROBOT).status_code == 401
    assert logged_in(links[0].guardian).get(ROBOT).status_code == 403


def test_volume_and_reconnect_are_recorded_as_commands(senior, robot):
    robot.member = senior
    robot.save()
    client = logged_in(senior)
    response = send(client, "patch", ROBOT, {"volume": 30})
    assert response.status_code == 202
    data = response.json()
    # 소리는 로봇이 바꿨다고 알려 줄 때 바뀐다
    assert data["volume"] == 60 and data["command"]["status"] == "queued"
    assert client.post(RECONNECT).status_code == 202
    rows = list(RobotCommand.objects.order_by("command_id").values_list("command_type", "params", "status", "requested_by"))
    assert rows == [("set_volume", {"volume": 30}, "queued", senior.pk), ("reconnect", {}, "queued", senior.pk)]


@pytest.mark.parametrize("volume", [-1, 101, "30", True, None])
def test_wrong_volume(senior, robot, volume):
    robot.member = senior
    robot.save()
    assert send(logged_in(senior), "patch", ROBOT, {"volume": volume}).status_code == 400
    assert not RobotCommand.objects.exists()


def test_commands_need_robot(senior):
    assert send(logged_in(senior), "patch", ROBOT, {"volume": 30}).status_code == 404
    assert logged_in(senior).post(RECONNECT).status_code == 404


def test_care_robot(senior, robot, links, django_user_model):
    robot.member = senior
    robot.save()
    primary, general = links
    url = lambda link: reverse("care-robot", args=[link.link_id])  # noqa: E731
    assert logged_in(general.guardian).get(url(general)).json()["volume"] == 60
    assert send(logged_in(general.guardian), "patch", url(general), {"volume": 10}).status_code == 403
    assert send(logged_in(primary.guardian), "patch", url(primary), {"volume": 10}).status_code == 202
    stranger = django_user_model.objects.create_user("x", password="x", role="guardian")
    assert logged_in(stranger).get(url(primary)).status_code == 404


# 덕이 일지


def test_journal_pages_with_cursor(senior, links):
    now = timezone.now()
    for n in range(5):
        JournalEntry.objects.create(member=senior, kind="patrol", text=f"순찰 {n}", at=now - timedelta(hours=n))
    # 같은 시각 두 줄도 겹치거나 빠지지 않는다
    JournalEntry.objects.create(member=senior, kind="medicine", text="약 확인", at=now - timedelta(hours=2))
    url = reverse("care-journal", args=[links[1].link_id])
    client = logged_in(links[1].guardian)
    first = client.get(url, {"limit": 4}).json()
    assert len(first["items"]) == 4 and first["next_cursor"]
    second = client.get(url, {"limit": 4, "before": first["next_cursor"]}).json()
    assert second["next_cursor"] is None
    ids = [i["log_id"] for i in first["items"] + second["items"]]
    assert len(ids) == len(set(ids)) == 6
    assert set(first["items"][0]) == {"log_id", "kind", "text", "at"}


@pytest.mark.parametrize("query", [{"limit": 0}, {"limit": "x"}, {"before": "abc"}, {"before": "99999"}])
def test_wrong_journal_query(senior, links, query):
    url = reverse("care-journal", args=[links[0].link_id])
    assert logged_in(links[0].guardian).get(url, query).status_code == 400


def test_journal_is_for_linked_guardians(senior, links, django_user_model):
    url = reverse("care-journal", args=[links[0].link_id])
    assert logged_in(links[1].guardian).get(url).status_code == 404  # 남의 연결 번호
    assert Client().get(url).status_code == 401
