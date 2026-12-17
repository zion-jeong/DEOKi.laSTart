from datetime import UTC, datetime, timedelta
from urllib.parse import parse_qs, urlparse

import pytest
from django.core.management import CommandError, call_command
from django.urls import reverse
from django.utils import timezone

from apps.glucose import services
from apps.glucose.models import CgmConnection, GlucoseReading
from integrations.cgm.dexcom_sandbox.client import DexcomAuthError, DexcomClient, Egv, TokenSet

pytestmark = pytest.mark.django_db
LAST = datetime(2026, 1, 10, tzinfo=UTC)


class FakeClient(DexcomClient):
    def __init__(self):
        super().__init__("id", "secret", "http://localhost/cb")
        self.refreshed = []
        self.window = None
        self.range = (LAST - timedelta(days=90), LAST)

    def exchange_code(self, code):
        if code == "expired":
            raise DexcomAuthError("만료")
        return TokenSet("access", "refresh", 7200)

    def refresh(self, refresh_token):
        self.refreshed.append(refresh_token)
        return TokenSet("access-2", "refresh-2", 7200)

    def get_egv_range(self, access_token):
        return self.range

    def get_egvs(self, access_token, start, end):
        self.window = (start, end)
        return [
            Egv("r1", LAST, 120, "ok", "flat", 0.1),
            Egv("r2", LAST - timedelta(minutes=5), None, "low", "", None),
        ]


@pytest.fixture
def fake(monkeypatch):
    client = FakeClient()
    monkeypatch.setattr("apps.glucose.views.dexcom_client", lambda: client)
    monkeypatch.setattr(
        "apps.glucose.management.commands.sync_dexcom.dexcom_client", lambda: client
    )
    return client


@pytest.fixture
def user(django_user_model):
    return django_user_model.objects.create_user("senior", password="pw", role="senior")


@pytest.fixture
def connection(user):
    return CgmConnection.objects.create(
        user=user,
        source=services.SOURCE,
        access_token="access",
        refresh_token="refresh",
        access_token_expires_at=timezone.now() + timedelta(hours=2),
    )


def start_connect(client):
    response = client.get(reverse("dexcom:connect"))
    return parse_qs(urlparse(response["Location"]).query)["state"][0]


def test_connect_requires_login(client):
    assert reverse("admin:login") in client.get(reverse("dexcom:connect"))["Location"]


def test_callback_saves_connection(client, user, fake):
    client.force_login(user)
    state = start_connect(client)
    response = client.get(reverse("dexcom:callback"), {"code": "ok", "state": state})
    assert response.status_code == 200
    assert "access" not in response.content.decode()
    assert CgmConnection.objects.get(user=user).refresh_token == "refresh"


@pytest.mark.parametrize("state", ["wrong", "", "한글"])
def test_callback_rejects_bad_state(client, user, fake, state):
    client.force_login(user)
    start_connect(client)
    response = client.get(reverse("dexcom:callback"), {"code": "ok", "state": state})
    assert response.status_code == 400
    assert not CgmConnection.objects.exists()


@pytest.mark.parametrize("params", [{"error": "access_denied"}, {"code": "expired"}, {}])
def test_callback_failures(client, user, fake, params):
    client.force_login(user)
    state = start_connect(client)
    response = client.get(reverse("dexcom:callback"), {**params, "state": state})
    assert response.status_code == 400
    assert not CgmConnection.objects.exists()


def test_sync_is_idempotent(connection, fake):
    assert services.sync_dexcom(connection, fake) == 2
    assert services.sync_dexcom(connection, fake) == 0
    assert GlucoseReading.objects.count() == 2
    assert fake.refreshed == []
    start, end = fake.window
    assert start < LAST < end and end - start == timedelta(days=1)


def test_sync_rotates_expired_token(connection, fake):
    connection.access_token_expires_at = timezone.now()
    connection.save()
    services.sync_dexcom(connection, fake)
    connection.refresh_from_db()
    assert fake.refreshed == ["refresh"]
    assert connection.refresh_token == "refresh-2"
    assert connection.last_synced_at


def test_sync_without_data(connection, fake):
    fake.range = None
    assert services.sync_dexcom(connection, fake) == 0


def test_command(connection, fake, capsys):
    call_command("sync_dexcom")
    assert "2건" in capsys.readouterr().out


def test_command_without_connection():
    with pytest.raises(CommandError):
        call_command("sync_dexcom")


def test_admin_hides_tokens(admin_client, connection):
    connection.access_token = "SECRET-TOKEN"
    connection.save()
    url = reverse("admin:glucose_cgmconnection_change", args=[connection.pk])
    response = admin_client.get(url)
    assert response.status_code == 200
    assert "SECRET-TOKEN" not in response.content.decode()
