"""일정 · 일정 완료 표."""

from datetime import date, time

import pytest
from django.db import IntegrityError, transaction

from apps.schedules.models import Schedule, ScheduleDone

pytestmark = pytest.mark.django_db


def broken(make):
    try:
        with transaction.atomic():
            make()
    except IntegrityError:
        return True
    return False


@pytest.fixture
def senior(django_user_model):
    return django_user_model.objects.create_user("senior", password="x", role="senior")


def make(senior, **fields):
    values = {"member": senior, "kind": "medicine", "title": "아침 약", "date": date(2026, 12, 31), "time": time(8)}
    return Schedule.objects.create(**(values | fields))


def test_schedule_defaults(senior):
    schedule = make(senior)
    assert (schedule.repeat, schedule.weekdays, schedule.memo) == ("none", [], "")


def test_schedule_rejects_unknown_kind_and_repeat(senior):
    assert broken(lambda: make(senior, kind="x"))
    assert broken(lambda: make(senior, repeat="monthly"))


def test_done_once_per_day_and_removed_with_schedule(senior):
    schedule = make(senior, repeat="daily")
    ScheduleDone.objects.create(schedule=schedule, done_on=date(2026, 12, 31))
    ScheduleDone.objects.create(schedule=schedule, done_on=date(2027, 1, 1))
    assert broken(lambda: ScheduleDone.objects.create(schedule=schedule, done_on=date(2026, 12, 31)))
    schedule.delete()
    assert not ScheduleDone.objects.exists()
