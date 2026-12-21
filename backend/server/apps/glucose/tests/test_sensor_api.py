from datetime import timedelta

import pytest
from django.urls import reverse
from django.utils import timezone

from apps.glucose.models import CgmSensor

pytestmark = pytest.mark.django_db
URL = reverse("cgm-sensor")


@pytest.fixture
def user(client, django_user_model):
    user = django_user_model.objects.create_user("senior", password="x", role="senior")
    client.force_login(user)
    return user


@pytest.fixture
def sensor(user):
    return CgmSensor.objects.create(
        user=user, name="덱스콤 G7", attached_on=timezone.localdate() - timedelta(days=3), wear_days=10
    )


def patch(client, body):
    return client.patch(URL, body, content_type="application/json")


def test_requires_login(client):
    assert client.get(URL).status_code == 401


def test_no_sensor_is_null(client, user):
    response = client.get(URL)
    assert response.status_code == 200
    assert response.content == b"null"
    assert patch(client, {"attached_on": timezone.localdate().isoformat()}).status_code == 404


def test_get_and_change_attached_day(client, sensor):
    today = timezone.localdate()
    assert client.get(URL).json() == {
        "name": "덱스콤 G7",
        "attached_on": (today - timedelta(days=3)).isoformat(),
        "wear_days": 10,
        "connected": True,
    }
    response = patch(client, {"attached_on": (today - timedelta(days=10)).isoformat()})
    assert response.status_code == 200
    assert response.json()["attached_on"] == (today - timedelta(days=10)).isoformat()
    sensor.refresh_from_db()
    assert sensor.attached_on == today - timedelta(days=10)


@pytest.mark.parametrize("days_ago", [-1, 11])
def test_rejects_day_out_of_range(client, sensor, days_ago):
    day = timezone.localdate() - timedelta(days=days_ago)
    assert patch(client, {"attached_on": day.isoformat()}).status_code == 400


@pytest.mark.parametrize("body", ["", "[]", '{"attached_on": "2026-02-30"}', '{"attached_on": 3}', "{}"])
def test_rejects_bad_body(client, sensor, body):
    assert client.patch(URL, body, content_type="application/json").status_code == 400


def test_sees_only_own_sensor(client, sensor, django_user_model):
    other = django_user_model.objects.create_user("other", password="x", role="senior")
    client.force_login(other)
    assert client.get(URL).content == b"null"
