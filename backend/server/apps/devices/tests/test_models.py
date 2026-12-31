"""덕이 로봇 표."""

import pytest
from django.db import IntegrityError, transaction

from apps.devices.models import Robot

pytestmark = pytest.mark.django_db


def broken(make):
    try:
        with transaction.atomic():
            make()
    except IntegrityError:
        return True
    return False


def test_robot_defaults_and_unique_code():
    robot = Robot.objects.create(device_code="123456")
    assert (robot.member, robot.volume, robot.battery, robot.connected) == (None, 60, None, False)
    assert broken(lambda: Robot.objects.create(device_code="123456"))


def test_robot_ranges():
    assert broken(lambda: Robot.objects.create(device_code="000001", volume=101))
    assert broken(lambda: Robot.objects.create(device_code="000002", battery=101))


def test_robot_is_freed_when_member_leaves(django_user_model):
    senior = django_user_model.objects.create_user("senior", password="x", role="senior")
    robot = Robot.objects.create(device_code="123456", member=senior)
    assert senior.robot == robot
    senior.delete()
    robot.refresh_from_db()
    assert robot.member is None
