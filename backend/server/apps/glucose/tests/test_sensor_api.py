from datetime import UTC, datetime, timedelta

import pytest
from django.urls import reverse
from django.utils import timezone

from apps.glucose import services
from apps.glucose.models import CgmConnection, CgmSensor
from integrations.cgm.dexcom_sandbox.client import DexcomAuthError, DexcomClient, DexcomError, Egv

pytestmark = pytest.mark.django_db
URL = reverse("cgm-sensor")
LAST = datetime(2026, 1, 10, tzinfo=UTC)
TRANSMITTER = "da22f0e7553960ec8141aea4e3253bbf4dd53f5deaabd6a1ecd0ea3646ba2e17"


class FakeClient(DexcomClient):
    def __init__(self):
        super().__init__("id", "secret", "http://localhost/cb")
        self.range = (LAST - timedelta(days=90), LAST)
        self.egvs = [
            Egv("r1", LAST - timedelta(minutes=5), 118, "ok", "", None, "OLD-ONE"),
            Egv("r2", LAST, 120, "ok", "", None, TRANSMITTER),
        ]
        self.error = None

    def get_egv_range(self, access_token):
        if self.error:
            raise self.error
        return self.range

    def get_egvs(self, access_token, start, end):
        return [egv for egv in self.egvs if start <= egv.measured_at < end]


@pytest.fixture
def fake(monkeypatch):
    client = FakeClient()
    monkeypatch.setattr("apps.glucose.views.dexcom_client", lambda: client)
    return client


@pytest.fixture
def user(client, django_user_model):
    user = django_user_model.objects.create_user("senior", password="x", role="senior")
    client.force_login(user)
    return user


@pytest.fixture
def connection(user):
    return CgmConnection.objects.create(
        user=user,
        source=services.SOURCE,
        access_token="access",
        refresh_token="refresh",
        access_token_expires_at=timezone.now() + timedelta(hours=2),
    )


@pytest.fixture
def sensor(user):
    return CgmSensor.objects.create(
        member=user, serial_no="OLD", connected_on=timezone.localdate() - timedelta(days=3), wear_days=10
    )


def patch(client, body):
    return client.patch(URL, body, content_type="application/json")


def test_requires_login(client):
    assert client.get(URL).status_code == 401
    assert client.post(URL).status_code == 401


def test_no_sensor_is_null(client, user):
    response = client.get(URL)
    assert response.status_code == 200
    assert response.content == b"null"
    assert patch(client, {"wear_days": 10}).status_code == 404


def test_get_sensor(client, sensor):
    assert client.get(URL).json() == {
        "sensor_name": "케어센스 에어",
        "serial_no": "OLD",
        "connected_on": (timezone.localdate() - timedelta(days=3)).isoformat(),
        "wear_days": 10,
        "connected": True,
        "last_received_at": None,
    }


def test_register_takes_serial_from_latest_record(client, connection, fake):
    response = client.post(URL)
    assert response.status_code == 200
    data = response.json()
    assert data["serial_no"] == TRANSMITTER[:16].upper()
    assert data["sensor_name"] == "케어센스 에어"
    assert data["connected_on"] == timezone.localdate().isoformat()
    assert data["wear_days"] == 15
    assert data["last_received_at"] == LAST.isoformat()


def test_register_replaces_old_sensor(client, connection, fake, sensor):
    assert client.post(URL).status_code == 200
    assert CgmSensor.objects.count() == 1
    sensor.refresh_from_db()
    assert sensor.serial_no == TRANSMITTER[:16].upper()
    assert (sensor.connected_on, sensor.wear_days) == (timezone.localdate(), 15)


def test_register_without_connection_asks_to_connect(client, user, fake):
    response = client.post(URL)
    assert response.status_code == 409
    assert not CgmSensor.objects.exists()


@pytest.mark.parametrize("change", ["no_range", "no_transmitter"])
def test_register_without_data(client, connection, fake, change):
    if change == "no_range":
        fake.range = None
    else:
        fake.egvs = [Egv("r1", LAST, 120, "ok", "", None)]
    assert client.post(URL).status_code == 400
    assert not CgmSensor.objects.exists()


@pytest.mark.parametrize("error, status", [(DexcomAuthError("x"), 409), (DexcomError("x"), 502)])
def test_register_source_errors(client, connection, fake, error, status):
    fake.error = error
    assert client.post(URL).status_code == status


def test_guardian_cannot_register(client, django_user_model, fake):
    guardian = django_user_model.objects.create_user("guardian", password="x", role="guardian")
    client.force_login(guardian)
    assert client.post(URL).status_code == 403
    assert patch(client, {"wear_days": 10}).status_code == 403


def test_change_wear_days(client, sensor):
    response = patch(client, {"wear_days": 7})
    assert response.status_code == 200
    assert response.json()["wear_days"] == 7
    sensor.refresh_from_db()
    assert sensor.wear_days == 7


@pytest.mark.parametrize(
    "body", ["", "[]", "{}", '{"wear_days": 0}', '{"wear_days": 16}', '{"wear_days": "7"}', '{"wear_days": true}']
)
def test_rejects_bad_wear_days(client, sensor, body):
    assert client.patch(URL, body, content_type="application/json").status_code == 400


def test_sees_only_own_sensor(client, sensor, django_user_model):
    other = django_user_model.objects.create_user("other", password="x", role="senior")
    client.force_login(other)
    assert client.get(URL).content == b"null"
