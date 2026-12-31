from datetime import UTC, datetime, timedelta

import pytest
from django.urls import reverse
from django.utils import timezone

from apps.glucose.levels import level_for
from apps.glucose.models import GlucoseReading

pytestmark = pytest.mark.django_db
URL = reverse("glucose-readings")
LAST = datetime(2026, 1, 10, tzinfo=UTC)


def add_reading(user, minutes_ago, value=120, **extra):
    return GlucoseReading.objects.create(
        member=user,
        reading_source="cgm",
        measured_at=LAST - timedelta(minutes=minutes_ago),
        value_mg_dl=value,
        glucose_level=level_for(value, "low"),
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


def test_other_methods_not_allowed(client, user):
    assert client.put(URL).status_code == 405
    assert client.delete(URL).status_code == 405


def test_response_format(client, user):
    reading = add_reading(user, 0)
    response = client.get(URL)
    assert response.json() == {
        "readings": [
            {
                "reading_id": reading.reading_id,
                "measured_at": "2026-01-10T00:00:00Z",
                "value_mg_dl": 120,
                "glucose_level": "target",
                "reading_source": "cgm",
                "moment": "",
            }
        ],
        "has_more": False,
    }
    assert "no-store" in response["Cache-Control"]


def test_empty(client, user):
    assert client.get(URL).json() == {"readings": [], "has_more": False}


def test_returns_only_own_readings(client, user, django_user_model):
    other = django_user_model.objects.create_user("other", password="pw", role="senior")
    add_reading(other, 0, 200)
    add_reading(user, 5, 100)
    assert values(client.get(URL)) == [100]
    assert values(client.get(URL, {"member": other.pk})) == [100]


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


# 직접 입력 (사용자만, 40~500 mg/dL, 지난 24시간 안)


def add_manual(client, **body):
    return client.post(URL, body, content_type="application/json")


def test_manual_input_now(client, user):
    response = add_manual(client, value_mg_dl=260)
    assert response.status_code == 201
    data = response.json()
    assert (data["value_mg_dl"], data["glucose_level"], data["reading_source"]) == (260, "very_high", "manual")
    saved = GlucoseReading.objects.get()
    assert (saved.member, saved.reading_source) == (user, "manual")
    assert timezone.now() - saved.measured_at < timedelta(minutes=1)
    # 목록에도 나온다
    assert client.get(URL).json()["readings"][0]["reading_source"] == "manual"


def test_manual_input_with_time(client, user):
    at = timezone.now() - timedelta(hours=3)
    response = add_manual(client, value_mg_dl=65, measured_at=at.isoformat())
    assert response.status_code == 201
    assert response.json()["glucose_level"] == "low"
    assert GlucoseReading.objects.get().measured_at == at


@pytest.mark.parametrize("value", [39, 501, "120", 120.5, True, None])
def test_manual_input_rejects_bad_value(client, user, value):
    assert add_manual(client, value_mg_dl=value).status_code == 400
    assert not GlucoseReading.objects.exists()


@pytest.mark.parametrize("value", [40, 500])
def test_manual_input_range_edges(client, user, value):
    assert add_manual(client, value_mg_dl=value).status_code == 201


@pytest.mark.parametrize(
    "measured_at",
    [
        lambda now: (now - timedelta(hours=25)).isoformat(),
        lambda now: (now + timedelta(hours=1)).isoformat(),
        lambda now: now.replace(tzinfo=None).isoformat(),
        lambda now: "어제",
        lambda now: 123,
    ],
)
def test_manual_input_rejects_bad_time(client, user, measured_at):
    response = add_manual(client, value_mg_dl=120, measured_at=measured_at(timezone.now()))
    assert response.status_code == 400


def test_manual_input_same_time_once(client, user):
    at = (timezone.now() - timedelta(minutes=10)).isoformat()
    assert add_manual(client, value_mg_dl=120, measured_at=at).status_code == 201
    assert add_manual(client, value_mg_dl=130, measured_at=at).status_code == 400
    assert GlucoseReading.objects.count() == 1


def test_manual_input_keeps_cgm_record_at_same_time(client, user):
    at = timezone.now() - timedelta(minutes=10)
    GlucoseReading.objects.create(
        member=user, reading_source="cgm", measured_at=at, value_mg_dl=100, glucose_level="target"
    )
    assert add_manual(client, value_mg_dl=120, measured_at=at.isoformat()).status_code == 201


def test_only_senior_inputs(client, django_user_model):
    assert add_manual(client, value_mg_dl=120).status_code == 401
    guardian = django_user_model.objects.create_user("guardian", password="pw", role="guardian")
    client.force_login(guardian)
    assert add_manual(client, value_mg_dl=120).status_code == 403
