"""직접 입력 혈당의 측정 시점 · 고치기 · 지우기, 측정기 붙인 날 바꾸기."""

from datetime import date, timedelta

import pytest
from django.test import Client
from django.urls import reverse
from django.utils import timezone

from apps.alerts.models import Alert
from apps.glucose.models import CgmSensor, GlucoseReading

pytestmark = pytest.mark.django_db
READINGS = reverse("glucose-readings")
SENSOR = reverse("cgm-sensor")


def detail(reading_id):
    return reverse("glucose-reading", args=[reading_id])


def logged_in(user):
    client = Client()
    client.force_login(user)
    return client


@pytest.fixture
def senior(django_user_model):
    return django_user_model.objects.create_user("senior", password="pw", role="senior")


@pytest.fixture
def client_(senior):
    return logged_in(senior)


def add(client, value=120, **extra):
    return client.post(READINGS, {"value_mg_dl": value, **extra}, content_type="application/json")


def patch(client, url, body):
    return client.patch(url, body, content_type="application/json")


def test_moment_is_saved_and_listed(client_):
    response = add(client_, moment=" 식후 2시간 ")
    assert response.status_code == 201
    assert response.json()["moment"] == "식후 2시간"
    assert response.json()["reading_id"]
    assert client_.get(READINGS).json()["readings"][0]["moment"] == "식후 2시간"


@pytest.mark.parametrize("moment", ["가" * 21, 3])
def test_wrong_moment(client_, moment):
    assert add(client_, moment=moment).status_code == 400


def test_edit_manual_reading_recomputes_level(client_):
    reading_id = add(client_, 120).json()["reading_id"]
    response = patch(client_, detail(reading_id), {"value_mg_dl": 300, "moment": "운동 후"})
    assert response.status_code == 200
    assert (response.json()["value_mg_dl"], response.json()["glucose_level"], response.json()["moment"]) == (
        300,
        "very_high",
        "운동 후",
    )


@pytest.mark.parametrize("body", [{"value_mg_dl": 39}, {"value_mg_dl": "120"}, {"measured_at": "어제"}])
def test_edit_rejects_bad_value(client_, body):
    reading_id = add(client_, 120).json()["reading_id"]
    assert patch(client_, detail(reading_id), body).status_code == 400
    assert GlucoseReading.objects.get().value_mg_dl == 120


def test_delete_manual_reading_keeps_alerts(client_, senior, django_user_model):
    guardian = django_user_model.objects.create_user("g", password="x", role="guardian")
    senior.guardian_links.create(guardian=guardian, approved=True, level="primary")
    reading_id = add(client_, 45).json()["reading_id"]
    response = client_.delete(detail(reading_id))
    assert response.status_code == 200 and response.json()["detail"]
    assert not GlucoseReading.objects.exists()
    assert Alert.objects.filter(member=guardian, alert_type="emergency").exists()


def test_cgm_reading_cannot_be_changed(client_, senior):
    reading = GlucoseReading.objects.create(
        member=senior, reading_source="cgm", measured_at=timezone.now(), value_mg_dl=100, glucose_level="target"
    )
    assert patch(client_, detail(reading.pk), {"value_mg_dl": 120}).status_code == 403
    assert client_.delete(detail(reading.pk)).status_code == 403


def test_others_reading_is_not_found(client_, django_user_model):
    other = django_user_model.objects.create_user("other", password="pw", role="senior")
    reading_id = add(logged_in(other), 120).json()["reading_id"]
    assert patch(client_, detail(reading_id), {"value_mg_dl": 130}).status_code == 404
    assert client_.delete(detail(reading_id)).status_code == 404
    assert Client().delete(detail(reading_id)).status_code == 401


# 측정기 붙인 날


@pytest.fixture
def sensor(senior):
    return CgmSensor.objects.create(member=senior, serial_no="S1", connected_on=date(2026, 12, 1))


def test_change_connected_on(client_, sensor):
    day = (timezone.localdate() - timedelta(days=2)).isoformat()
    response = patch(client_, SENSOR, {"connected_on": day})
    assert response.status_code == 200
    assert response.json()["connected_on"] == day


@pytest.mark.parametrize("value", ["2999-01-01", "12/19", None, 20261219])
def test_wrong_connected_on(client_, sensor, value):
    assert patch(client_, SENSOR, {"connected_on": value}).status_code == 400
    sensor.refresh_from_db()
    assert sensor.connected_on == date(2026, 12, 1)


def test_wear_days_still_works(client_, sensor):
    assert patch(client_, SENSOR, {"wear_days": 10}).json()["wear_days"] == 10
