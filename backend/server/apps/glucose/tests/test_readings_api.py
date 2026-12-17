from datetime import UTC, datetime, timedelta

import pytest
from django.urls import reverse

from apps.glucose.models import CgmSource, GlucoseReading

pytestmark = pytest.mark.django_db
URL = reverse("glucose-readings")
LAST = datetime(2026, 1, 10, tzinfo=UTC)


def add_reading(user, minutes_ago, value=120, **extra):
    return GlucoseReading.objects.create(
        user=user,
        source=CgmSource.DEXCOM_SANDBOX,
        external_id=f"r{minutes_ago}",
        measured_at=LAST - timedelta(minutes=minutes_ago),
        value_mg_dl=value,
        **extra,
    )


@pytest.fixture
def user(client, django_user_model):
    user = django_user_model.objects.create_user("senior", password="pw", role="senior")
    client.force_login(user)
    return user


def values(response):
    assert response.status_code == 200
    return [row["value_mg_dl"] for row in response.json()["readings"]]


def test_requires_login(client):
    assert client.get(URL).status_code == 401


def test_is_read_only(client, user):
    assert client.post(URL).status_code == 405


def test_response_format(client, user):
    add_reading(user, 0, status="ok", trend="flat", trend_rate=0.1)
    response = client.get(URL)
    assert response.json() == {
        "readings": [
            {
                "measured_at": "2026-01-10T00:00:00Z",
                "value_mg_dl": 120,
                "status": "ok",
                "trend": "flat",
                "trend_rate": 0.1,
                "source": "dexcom_sandbox",
            }
        ],
        "has_more": False,
    }
    assert "no-store" in response["Cache-Control"]


def test_empty(client, user):
    assert client.get(URL).json() == {"readings": [], "has_more": False}


def test_returns_only_own_readings(client, user, django_user_model):
    other = django_user_model.objects.create_user("other", password="pw")
    add_reading(other, 0, 200)
    add_reading(user, 5, 100)
    assert values(client.get(URL)) == [100]
    assert values(client.get(URL, {"user": other.pk})) == [100]


def test_newest_first_with_limit(client, user):
    for minutes, value in [(10, 100), (0, 120), (5, None)]:
        add_reading(user, minutes, value)
    assert values(client.get(URL)) == [120, None, 100]
    limited = client.get(URL, {"limit": 2})
    assert values(limited) == [120, None]
    assert limited.json()["has_more"] is True
    assert client.get(URL, {"limit": 3}).json()["has_more"] is False


def test_period_includes_start_and_excludes_end(client, user):
    for minutes, value in [(10, 100), (5, 110), (0, 120)]:
        add_reading(user, minutes, value)
    response = client.get(URL, {"start": "2026-01-09T23:50:00Z", "end": "2026-01-10T09:00:00+09:00"})
    assert values(response) == [110, 100]


@pytest.mark.parametrize(
    "params",
    [
        {"limit": "0"},
        {"limit": "8641"},
        {"limit": "abc"},
        {"start": "yesterday"},
        {"start": ""},
        {"start": "2026-01-10T00:00:00"},
        {"end": "2026-13-40T00:00:00Z"},
        {"start": "2026-01-10T00:00:00Z", "end": "2026-01-09T00:00:00Z"},
    ],
)
def test_rejects_bad_query(client, user, params):
    response = client.get(URL, params)
    assert response.status_code == 400
    assert response.json()["detail"]
