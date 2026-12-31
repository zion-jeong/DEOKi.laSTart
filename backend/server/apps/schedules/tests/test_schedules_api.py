"""일정 API: 펼쳐 보기, 추가 · 고치기 · 지우기, 그 날 했음."""

from datetime import date, timedelta

import pytest
from django.test import Client
from django.urls import reverse
from django.utils import timezone

from apps.schedules.models import Schedule, ScheduleDone

pytestmark = pytest.mark.django_db
LIST = reverse("schedules:list")


def detail(schedule_id):
    return reverse("schedules:detail", args=[schedule_id])


def done_url(schedule_id):
    return reverse("schedules:done", args=[schedule_id])


def logged_in(user):
    client = Client()
    client.force_login(user)
    return client


def send(client, method, url, body):
    return getattr(client, method)(url, body, content_type="application/json")


@pytest.fixture
def senior(django_user_model):
    return django_user_model.objects.create_user("senior", password="x", role="senior")


@pytest.fixture
def client_(senior):
    return logged_in(senior)


def get(client, start, end):
    return client.get(LIST, {"from": start, "to": end})


BODY = {"kind": "medicine", "title": "점심 약", "date": "2026-12-01", "time": "12:30"}


def test_add_and_list_one_time(client_):
    response = send(client_, "post", LIST, {**BODY, "memo": "식후"})
    assert response.status_code == 201
    row = response.json()
    assert (row["kind"], row["title"], row["memo"], row["date"], row["time"], row["done"], row["repeat"], row["weekdays"]) == (
        "medicine", "점심 약", "식후", "2026-12-01", "12:30", False, "none", []
    )
    rows = get(client_, "2026-12-01", "2026-12-31").json()["schedules"]
    assert [r["date"] for r in rows] == ["2026-12-01"]


def test_daily_and_weekly_are_expanded(client_):
    send(client_, "post", LIST, {**BODY, "repeat": "daily"})
    # 2026-12-06은 일요일(0), 12-09는 수요일(3)
    send(client_, "post", LIST, {**BODY, "kind": "walk", "title": "산책", "time": "09:00", "repeat": "weekly", "weekdays": [3, 0]})
    rows = get(client_, "2026-12-05", "2026-12-09").json()["schedules"]
    assert [(r["date"], r["title"]) for r in rows] == [
        ("2026-12-05", "점심 약"),
        ("2026-12-06", "산책"),
        ("2026-12-06", "점심 약"),
        ("2026-12-07", "점심 약"),
        ("2026-12-08", "점심 약"),
        ("2026-12-09", "산책"),
        ("2026-12-09", "점심 약"),
    ]
    assert rows[1]["weekdays"] == [0, 3]
    # 시작 날 앞에는 없다
    assert get(client_, "2026-11-01", "2026-11-30").json()["schedules"] == []


@pytest.mark.parametrize(
    "body",
    [
        {"kind": "sleep"},
        {"title": ""},
        {"title": "가" * 51},
        {"memo": "가" * 201},
        {"date": "2026/12/01"},
        {"time": "25:00"},
        {"time": "12:30:00"},
        {"repeat": "monthly"},
        {"repeat": "weekly"},
        {"repeat": "weekly", "weekdays": [7]},
        {"repeat": "weekly", "weekdays": "월"},
    ],
)
def test_wrong_schedule(client_, body):
    response = send(client_, "post", LIST, {**BODY, **body})
    assert response.status_code == 400 and response.json()["detail"]
    assert not Schedule.objects.exists()


def test_other_kind(client_):
    assert send(client_, "post", LIST, {**BODY, "kind": "other"}).status_code == 201


@pytest.mark.parametrize("query", [{}, {"from": "2026-12-01"}, {"from": "2026-12-31", "to": "2026-12-01"}, {"from": "2026-01-01", "to": "2026-12-31"}])
def test_wrong_range(client_, query):
    assert client_.get(LIST, query).status_code == 400


def test_patch_changes_whole_series(client_):
    schedule_id = send(client_, "post", LIST, {**BODY, "repeat": "daily"}).json()["schedule_id"]
    response = send(client_, "patch", detail(schedule_id), {"time": "13:00"})
    assert response.status_code == 200 and response.json()["time"] == "13:00"
    rows = get(client_, "2026-12-01", "2026-12-03").json()["schedules"]
    assert {r["time"] for r in rows} == {"13:00"}


def test_delete_repeat_keeps_past_done_records(client_):
    start = timezone.localdate() - timedelta(days=3)
    schedule_id = send(client_, "post", LIST, {**BODY, "date": start.isoformat(), "repeat": "daily"}).json()["schedule_id"]
    send(client_, "post", done_url(schedule_id), {"date": start.isoformat(), "done": True})
    assert client_.delete(detail(schedule_id)).status_code == 200
    rows = get(client_, start.isoformat(), (start + timedelta(days=10)).isoformat()).json()["schedules"]
    # 어제까지만 남고, 지난 완료 기록은 그대로
    assert [r["date"] for r in rows] == [(start + timedelta(days=n)).isoformat() for n in range(3)]
    assert rows[0]["done"] is True


def test_delete_one_time_removes_it(client_):
    schedule_id = send(client_, "post", LIST, BODY).json()["schedule_id"]
    assert client_.delete(detail(schedule_id)).json()["detail"]
    assert not Schedule.objects.exists()


def test_mark_done_and_undo(client_):
    today = timezone.localdate()
    schedule_id = send(client_, "post", LIST, {**BODY, "date": today.isoformat(), "repeat": "daily"}).json()["schedule_id"]
    response = send(client_, "post", done_url(schedule_id), {"date": today.isoformat(), "done": True})
    assert response.status_code == 200 and response.json()["done"] is True
    assert get(client_, today.isoformat(), today.isoformat()).json()["schedules"][0]["done"] is True
    send(client_, "post", done_url(schedule_id), {"date": today.isoformat(), "done": True})
    assert ScheduleDone.objects.count() == 1
    send(client_, "post", done_url(schedule_id), {"date": today.isoformat(), "done": False})
    assert not ScheduleDone.objects.exists()


@pytest.mark.parametrize("offset, done", [(1, True), (-1, True), (0, "yes")])
def test_wrong_done(client_, offset, done):
    today = timezone.localdate()
    schedule_id = send(client_, "post", LIST, {**BODY, "date": today.isoformat()}).json()["schedule_id"]
    # 내일(아직), 어제(그 날 없는 일정), 참·거짓이 아닌 값
    day = (today + timedelta(days=offset)).isoformat()
    assert send(client_, "post", done_url(schedule_id), {"date": day, "done": done}).status_code == 400


def test_others_schedule_is_not_found(client_, django_user_model):
    other = logged_in(django_user_model.objects.create_user("other", password="x", role="senior"))
    schedule_id = send(other, "post", LIST, BODY).json()["schedule_id"]
    assert send(client_, "patch", detail(schedule_id), {"title": "x"}).status_code == 404
    assert client_.delete(detail(schedule_id)).status_code == 404
    assert send(client_, "post", done_url(schedule_id), {"date": "2026-12-01", "done": True}).status_code == 404
    assert get(client_, "2026-12-01", "2026-12-31").json()["schedules"] == []


def test_login_and_role(django_user_model):
    assert Client().get(LIST, {"from": "2026-12-01", "to": "2026-12-02"}).status_code == 401
    guardian = logged_in(django_user_model.objects.create_user("g", password="x", role="guardian"))
    assert guardian.get(LIST, {"from": "2026-12-01", "to": "2026-12-02"}).status_code == 403
