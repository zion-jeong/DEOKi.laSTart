from datetime import UTC, datetime, timedelta
from urllib.parse import parse_qs, urlparse

import pytest
from django.core.management import CommandError, call_command
from django.urls import reverse
from django.utils import timezone

from apps.glucose import services
from apps.glucose.models import CgmConnection, CgmSensor, GlucoseReading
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

    transmitter = ""

    def get_egvs(self, access_token, start, end):
        self.window = (start, end)
        return [
            Egv("r1", LAST, 120, "ok", "flat", 0.1, self.transmitter),
            Egv("r2", LAST - timedelta(minutes=5), None, "low", "", None, self.transmitter),
        ]


@pytest.fixture
def fake(monkeypatch):
    client = FakeClient()
    monkeypatch.setattr("apps.glucose.views.dexcom_client", lambda: client)
    monkeypatch.setattr(
        "apps.glucose.management.commands.sync_cgm.dexcom_client", lambda: client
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
    # 연동을 마치면 앱 측정기 화면으로 돌아간다. 기록에 송신기 번호가 없으면 측정기는 아직 등록 안 됨
    assert response.status_code == 302
    assert response["Location"] == "/settings/glucose-meter?connected=1"
    assert CgmConnection.objects.get(user=user).refresh_token == "refresh"
    assert not CgmSensor.objects.exists()


def test_callback_registers_sensor(client, user, fake):
    fake.transmitter = "abcdef0123456789ffff"
    client.force_login(user)
    state = start_connect(client)
    client.get(reverse("dexcom:callback"), {"code": "ok", "state": state})
    sensor = CgmSensor.objects.get(member=user)
    assert sensor.serial_no == "ABCDEF0123456789"
    assert sensor.connected_on == timezone.localdate()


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


def test_sync_updates_last_received(connection, fake, user):
    sensor = CgmSensor.objects.create(member=user, serial_no="S", connected_on=timezone.localdate())
    services.sync_dexcom(connection, fake)
    sensor.refresh_from_db()
    assert sensor.last_received_at == LAST


def test_sync_saves_levels_and_out_of_range(connection, fake):
    # 덱스콤 status low(숫자 없음) → out_low, 숫자는 비워 둔다.
    services.sync_dexcom(connection, fake)
    saved = dict(GlucoseReading.objects.values_list("measured_at", "glucose_level"))
    assert saved == {LAST: "target", LAST - timedelta(minutes=5): "out_low"}
    out_low = GlucoseReading.objects.get(glucose_level="out_low")
    assert (out_low.value_mg_dl, out_low.reading_source) == (None, "cgm")


def test_sync_skips_record_without_number_or_mark(connection, fake, monkeypatch):
    monkeypatch.setattr(
        fake, "get_egvs", lambda *a: [Egv("r1", LAST, None, "unknown", "", None), Egv("r2", LAST - timedelta(minutes=5), 99, "ok", "", None)]
    )
    assert services.sync_dexcom(connection, fake) == 1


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
    call_command("sync_cgm")
    assert "2건" in capsys.readouterr().out


def test_command_without_connection_is_quiet(capsys):
    """5분마다 자동 실행되므로 연동된 계정이 없어도 오류로 끝나지 않는다."""
    call_command("sync_cgm")
    assert "없습니다" in capsys.readouterr().out


def test_command_rejects_bad_days():
    with pytest.raises(CommandError):
        call_command("sync_cgm", days=31)


def test_admin_hides_tokens(admin_client, connection):
    connection.access_token = "SECRET-TOKEN"
    connection.save()
    url = reverse("admin:glucose_cgmconnection_change", args=[connection.pk])
    response = admin_client.get(url)
    assert response.status_code == 200
    assert "SECRET-TOKEN" not in response.content.decode()


def test_save_works_with_any_source_records(user):
    """저장은 공통 기록(CgmRecord)만 보므로 덱스콤이 아닌 측정기 변환기도 그대로 쓸 수 있다."""
    from integrations.cgm.records import OUT_HIGH, CgmRecord

    records = [CgmRecord(LAST, None, OUT_HIGH, "SERIAL1"), CgmRecord(LAST - timedelta(minutes=5), 75, None, "SERIAL1")]
    assert services.save_cgm_records(user, records) == 2
    assert services.register_sensor_from(user, records).serial_no == "SERIAL1"
    assert set(GlucoseReading.objects.values_list("glucose_level", flat=True)) == {"out_high", "target"}
