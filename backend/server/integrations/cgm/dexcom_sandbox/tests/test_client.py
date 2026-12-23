from datetime import UTC, datetime, timedelta
from urllib.parse import parse_qs, urlparse

import httpx
import pytest

from integrations.cgm.dexcom_sandbox.client import (
    DexcomAuthError,
    DexcomClient,
    DexcomError,
    parse_time,
)

START = datetime(2026, 1, 1, tzinfo=UTC)


def make_client(handler):
    return DexcomClient("id", "secret", "http://localhost/cb", httpx.MockTransport(handler))


def egv(**overrides):
    return {
        "recordId": "r1",
        "systemTime": "2026-01-01T00:00:00Z",
        "value": 120,
        "unit": "mg/dL",
        "status": "ok",
        "trend": "flat",
        "trendRate": 0.1,
        **overrides,
    }


def test_authorize_url_targets_sandbox():
    url = urlparse(make_client(lambda r: None).authorize_url("abc"))
    assert (url.netloc, url.path) == ("sandbox-api.dexcom.com", "/v3/oauth2/login")
    assert parse_qs(url.query)["state"] == ["abc"]


def test_exchange_code_sends_form():
    def handler(request):
        form = parse_qs(request.content.decode())
        assert form["grant_type"] == ["authorization_code"]
        assert form["code"] == ["the-code"]
        return httpx.Response(
            200, json={"access_token": "a", "refresh_token": "r", "expires_in": 7200}
        )

    assert make_client(handler).exchange_code("the-code").expires_in == 7200


@pytest.mark.parametrize(
    "status, error", [(400, DexcomAuthError), (401, DexcomAuthError), (500, DexcomError)]
)
def test_token_errors(status, error):
    with pytest.raises(error):
        make_client(lambda r: httpx.Response(status)).refresh("old")


def test_network_error_is_wrapped():
    def handler(request):
        raise httpx.ConnectTimeout("timeout")

    with pytest.raises(DexcomError):
        make_client(handler).get_egv_range("a")


def test_egv_range():
    body = {
        "egvs": {
            "start": {"systemTime": "2026-01-01T00:00:00"},
            "end": {"systemTime": "2026-01-02T00:00:00.172"},
        }
    }
    first, last = make_client(lambda r: httpx.Response(200, json=body)).get_egv_range("a")
    assert first == START
    assert last > START + timedelta(days=1)


@pytest.mark.parametrize(
    "text", ["2026-01-01T09:00:00", "2026-01-01T09:00:00Z", "2026-01-01T18:00:00+09:00"]
)
def test_parse_time_normalizes_to_utc(text):
    assert parse_time(text) == datetime(2026, 1, 1, 9, tzinfo=UTC)


def test_out_of_range_record_has_no_value():
    body = {"records": [egv(value=None, status="low")]}
    client = make_client(lambda r: httpx.Response(200, json=body))
    (record,) = client.get_egvs("a", START, START + timedelta(days=1))
    assert (record.value, record.status) == (None, "low")


def test_reads_transmitter_id():
    body = {"records": [egv(transmitterId="abc123"), egv(recordId="r2")]}
    client = make_client(lambda r: httpx.Response(200, json=body))
    first, second = client.get_egvs("a", START, START + timedelta(days=1))
    assert (first.transmitter_id, second.transmitter_id) == ("abc123", "")


def test_unexpected_unit_is_rejected():
    body = {"records": [egv(value=6, unit="mmol/L")]}
    client = make_client(lambda r: httpx.Response(200, json=body))
    with pytest.raises(DexcomError):
        client.get_egvs("a", START, START + timedelta(days=1))


@pytest.mark.parametrize("window", [timedelta(0), timedelta(days=30, seconds=1)])
def test_invalid_window(window):
    with pytest.raises(ValueError):
        make_client(lambda r: None).get_egvs("a", START, START + window)
