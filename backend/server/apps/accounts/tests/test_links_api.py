"""보호자 연결: 연결 코드(6자리 · 3분) → 바로 연결, 관계 저장, 주보호자 변경, 연결 해제."""

from datetime import timedelta

import pytest
from django.core.cache import cache
from django.test import Client
from django.urls import reverse
from django.utils import timezone

from apps.accounts.models import Guardianship
from apps.alerts.models import Alert

pytestmark = pytest.mark.django_db
CODE = reverse("links:code")
LINKS = reverse("links:links")
ME = reverse("auth:me")
SENIOR_NAME = "김영희"


@pytest.fixture(autouse=True)
def clear_failures():
    cache.clear()


def logged_in(user):
    client = Client()
    client.force_login(user)
    return client


def code_of(senior):
    return logged_in(senior).get(CODE).json()["code"]


def connect(client, code, **extra):
    return client.post(LINKS, {"code": code, **extra}, content_type="application/json")


def approve(client, link_id):
    return client.post(reverse("links:approve", args=[link_id]))


def make_primary(client, link_id):
    return client.post(reverse("links:primary", args=[link_id]))


def remove(client, link_id):
    return client.delete(reverse("links:detail", args=[link_id]))


def save_relation(client, link_id, payload):
    return client.patch(reverse("links:detail", args=[link_id]), payload, content_type="application/json")


@pytest.fixture
def senior(django_user_model):
    return django_user_model.objects.create_user("senior1", password="x", role="senior", name=SENIOR_NAME)


@pytest.fixture
def make_senior(django_user_model):
    def make(n):
        return django_user_model.objects.create_user(f"senior{n}", password="x", role="senior", name=f"사용자{n}")

    return make


@pytest.fixture
def make_guardian(django_user_model):
    def make(username):
        return django_user_model.objects.create_user(username, password="x", role="guardian", name=username)

    return make


@pytest.fixture
def linked(senior, make_guardian):
    """코드로 연결까지 마친 보호자 연결을 만든다."""

    def make(username, who=None):
        guardian = make_guardian(username)
        response = connect(logged_in(guardian), code_of(who or senior))
        assert response.status_code == 201
        return Guardianship.objects.get(pk=response.json()["link"]["link_id"])

    return make


def levels(senior):
    return dict(senior.guardian_links.values_list("guardian__username", "level"))


# 연결 코드


def test_code_is_six_digits_for_three_minutes(senior):
    client = logged_in(senior)
    first = client.get(CODE).json()
    assert len(first["code"]) == 6 and first["code"].isdigit()
    assert 175 <= first["expires_in"] <= 180
    # 시간 안에는 같은 코드
    assert client.get(CODE).json()["code"] == first["code"]


def test_expired_or_old_code_is_replaced_on_get(senior):
    client = logged_in(senior)
    old = client.get(CODE).json()["code"]
    senior.link_code_expires_at = timezone.now() - timedelta(seconds=1)
    senior.save()
    fresh = client.get(CODE).json()
    assert fresh["code"] != old and fresh["expires_in"] >= 175
    # 예전 10자리처럼 만료 시각이 없는 코드도 새로 만든다
    senior.refresh_from_db()
    senior.link_code_expires_at = None
    senior.save()
    assert client.get(CODE).json()["code"] != fresh["code"]


def test_reissue_code(senior, linked, make_guardian):
    link = linked("g1")
    old = code_of(senior)
    response = logged_in(senior).post(CODE)
    new = response.json()["code"]
    assert response.status_code == 200 and new != old and response.json()["expires_in"] >= 175
    # 연결된 보호자는 그대로
    assert Guardianship.objects.filter(pk=link.pk, approved=True).exists()
    g2 = logged_in(make_guardian("g2"))
    assert connect(g2, old).status_code == 400
    assert connect(g2, new).status_code == 201


def test_only_senior_gets_code(client, make_guardian):
    assert client.get(CODE).status_code == 401
    assert client.post(CODE).status_code in (401, 403)
    guardian = logged_in(make_guardian("g1"))
    assert guardian.get(CODE).status_code == 403
    assert guardian.post(CODE).status_code == 403


# 코드로 연결


def test_connect_without_approval(senior, make_guardian):
    guardian = logged_in(make_guardian("g1"))
    response = connect(guardian, code_of(senior))
    assert response.status_code == 201
    link = response.json()["link"]
    assert (link["name"], link["relation"], link["level"], link["approved"]) == (SENIOR_NAME, "", "primary", True)
    assert link["linked_at"]
    assert guardian.get(ME).json()["linked_senior"] == {"name": SENIOR_NAME}
    assert logged_in(senior).get(ME).json()["guardian_count"] == 1
    # 사용자에게 연결 알림
    alert = Alert.objects.get(member=senior)
    assert alert.alert_type == "link_request" and "g1님이 보호자로 연결됐어요" == alert.message
    assert alert.confirmed_at is None


def test_old_screen_fields_are_accepted(senior, make_guardian):
    response = connect(logged_in(make_guardian("g1")), code_of(senior), senior_name="아무 이름", relation="딸")
    assert response.status_code == 201
    assert response.json()["link"]["relation"] == "딸"


def test_first_is_primary_then_general(senior, linked):
    first, second = linked("g1"), linked("g2")
    assert (first.level, second.level) == ("primary", "general")


def test_code_works_once(senior, make_guardian):
    code = code_of(senior)
    assert connect(logged_in(make_guardian("g1")), code).status_code == 201
    assert connect(logged_in(make_guardian("g2")), code).status_code == 400


def test_expired_code_is_rejected(senior, make_guardian):
    code = code_of(senior)
    senior.refresh_from_db()
    senior.link_code_expires_at = timezone.now() - timedelta(seconds=1)
    senior.save()
    response = connect(logged_in(make_guardian("g1")), code)
    assert response.status_code == 400
    assert not Guardianship.objects.exists()


@pytest.mark.parametrize("payload", [{"code": "000000"}, {"code": ""}, {"code": 123456}, {}])
def test_wrong_code(senior, make_guardian, payload):
    code_of(senior)
    response = logged_in(make_guardian("g1")).post(LINKS, payload, content_type="application/json")
    assert response.status_code == 400
    assert response.json()["detail"]
    assert not Guardianship.objects.exists()


def test_too_many_wrong_codes(senior, make_guardian):
    guardian = logged_in(make_guardian("g1"))
    code = code_of(senior)
    wrong = "000000" if code != "000000" else "111111"
    for _ in range(5):
        assert connect(guardian, wrong).status_code == 400
    # 맞는 코드도 5분 동안 막힌다
    response = connect(guardian, code)
    assert response.status_code == 429
    assert response.json()["detail"]
    assert not Guardianship.objects.exists()


def test_too_many_wrong_codes_from_same_address(senior, make_guardian):
    code = code_of(senior)
    wrong = "000000" if code != "000000" else "111111"
    for n in range(5):
        connect(logged_in(make_guardian(f"g{n}")), wrong)
    assert connect(logged_in(make_guardian("other")), code).status_code == 429


def test_relation_up_to_20(senior, make_guardian):
    assert connect(logged_in(make_guardian("g1")), code_of(senior), relation="가" * 21).status_code == 400


def test_same_pair_connects_once(senior, linked):
    link = linked("g1")
    assert connect(logged_in(link.guardian), code_of(senior)).status_code == 400
    assert Guardianship.objects.count() == 1


def test_only_guardian_connects(client, senior):
    code = code_of(senior)
    assert connect(client, code).status_code == 401
    assert connect(logged_in(senior), code).status_code == 403


def test_up_to_three_guardians(senior, linked, make_guardian):
    for name in ("g1", "g2", "g3"):
        linked(name)
    assert levels(senior) == {"g1": "primary", "g2": "general", "g3": "general"}
    response = connect(logged_in(make_guardian("g4")), code_of(senior))
    assert response.status_code == 400
    assert "3명" in response.json()["detail"]


def test_guardian_links_up_to_five_seniors(make_senior, make_guardian):
    guardian = logged_in(make_guardian("g1"))
    for n in range(1, 6):
        assert connect(guardian, code_of(make_senior(n))).status_code == 201
    response = connect(guardian, code_of(make_senior(6)))
    assert response.status_code == 400
    assert "5명" in response.json()["detail"]
    assert len(guardian.get(LINKS).json()["seniors"]) == 5


# 관계 저장


def test_guardian_saves_relation(senior, linked):
    link = linked("g1")
    response = save_relation(logged_in(link.guardian), link.link_id, {"relation": "딸"})
    assert response.status_code == 200
    assert response.json()["link"]["relation"] == "딸"
    rows = logged_in(senior).get(LINKS).json()["guardians"]
    assert rows[0]["relation"] == "딸"


@pytest.mark.parametrize("payload", [{"relation": "가" * 21}, {"relation": 3}, {}])
def test_wrong_relation(senior, linked, payload):
    link = linked("g1")
    assert save_relation(logged_in(link.guardian), link.link_id, payload).status_code == 400


def test_only_that_guardian_saves_relation(senior, linked, make_guardian):
    link = linked("g1")
    assert save_relation(Client(), link.link_id, {"relation": "딸"}).status_code == 401
    assert save_relation(logged_in(senior), link.link_id, {"relation": "딸"}).status_code == 404
    assert save_relation(logged_in(make_guardian("g2")), link.link_id, {"relation": "딸"}).status_code == 404


# 예전 방식으로 남은 승인 대기 요청


def test_old_pending_request_can_still_be_approved(senior, linked, make_guardian):
    pending = Guardianship.objects.create(senior=senior, guardian=make_guardian("old"), relation="아들")
    assert approve(logged_in(pending.guardian), pending.link_id).status_code == 403
    assert approve(logged_in(senior), pending.link_id).status_code == 200
    assert levels(senior) == {"old": "primary"}
    assert approve(logged_in(senior), pending.link_id).status_code == 400


# 주보호자 변경


def test_senior_changes_primary(senior, linked):
    first, second = linked("g1"), linked("g2")
    response = make_primary(logged_in(senior), second.link_id)
    assert response.status_code == 200
    assert response.json()["link"]["level"] == "primary"
    assert levels(senior) == {"g1": "general", "g2": "primary"}
    assert make_primary(logged_in(senior), second.link_id).status_code == 200
    assert levels(senior) == {"g1": "general", "g2": "primary"}


def test_only_the_senior_changes_primary(senior, linked, make_senior):
    first, second = linked("g1"), linked("g2")
    assert make_primary(logged_in(second.guardian), second.link_id).status_code == 403
    assert make_primary(logged_in(make_senior(2)), second.link_id).status_code == 404
    assert levels(senior) == {"g1": "primary", "g2": "general"}


# 연결 해제


def test_removing_primary_promotes_earliest(senior, linked):
    first, second, third = linked("g1"), linked("g2"), linked("g3")
    assert remove(logged_in(senior), first.link_id).status_code == 200
    assert levels(senior) == {"g2": "primary", "g3": "general"}
    assert remove(logged_in(second.guardian), second.link_id).status_code == 200
    assert levels(senior) == {"g3": "primary"}


def test_cannot_remove_others_link(senior, linked, make_guardian, make_senior):
    link = linked("g1")
    assert remove(logged_in(make_guardian("g2")), link.link_id).status_code == 404
    assert remove(logged_in(make_senior(2)), link.link_id).status_code == 404
    assert remove(Client(), link.link_id).status_code == 401
    assert Guardianship.objects.exists()
