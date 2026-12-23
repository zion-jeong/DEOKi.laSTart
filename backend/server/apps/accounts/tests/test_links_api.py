"""보호자 연결: 요청 → 사용자 승인 · 거절, 주보호자 변경, 연결 해제."""

import pytest
from django.test import Client
from django.urls import reverse

from apps.accounts.models import Guardianship

pytestmark = pytest.mark.django_db
CODE = reverse("links:code")
LINKS = reverse("links:links")
ME = reverse("auth:me")
SENIOR_CODE = "1234567890"
SENIOR_NAME = "김영희"


def logged_in(user):
    client = Client()
    client.force_login(user)
    return client


def request_link(client, code=SENIOR_CODE, relation="딸", senior_name=SENIOR_NAME):
    return client.post(
        LINKS, {"senior_name": senior_name, "code": code, "relation": relation}, content_type="application/json"
    )


def approve(client, link_id):
    return client.post(reverse("links:approve", args=[link_id]))


def make_primary(client, link_id):
    return client.post(reverse("links:primary", args=[link_id]))


def remove(client, link_id):
    return client.delete(reverse("links:detail", args=[link_id]))


@pytest.fixture
def senior(django_user_model):
    return django_user_model.objects.create_user(
        "senior1", password="x", role="senior", name=SENIOR_NAME, link_code=SENIOR_CODE
    )


@pytest.fixture
def make_senior(django_user_model):
    def make(n):
        return django_user_model.objects.create_user(
            f"senior{n}", password="x", role="senior", name=f"사용자{n}", link_code=f"{n:010d}"
        )

    return make


@pytest.fixture
def make_guardian(django_user_model):
    def make(username):
        return django_user_model.objects.create_user(username, password="x", role="guardian", name=username)

    return make


@pytest.fixture
def linked(senior, make_guardian):
    """승인까지 마친 보호자 연결을 만든다."""

    def make(username):
        guardian = make_guardian(username)
        link_id = request_link(logged_in(guardian)).json()["link"]["link_id"]
        assert approve(logged_in(senior), link_id).status_code == 200
        return Guardianship.objects.get(pk=link_id)

    return make


def levels(senior):
    return dict(senior.guardian_links.values_list("guardian__username", "level"))


# 연결 코드


def test_code_stays_until_reissued(senior):
    client = logged_in(senior)
    assert client.get(CODE).json() == {"code": SENIOR_CODE}
    assert client.get(CODE).json() == {"code": SENIOR_CODE}


def test_reissue_code(senior, linked, make_guardian):
    link = linked("g1")
    waiting = logged_in(make_guardian("g2"))
    request_link(waiting)

    response = logged_in(senior).post(CODE)
    new_code = response.json()["code"]
    assert response.status_code == 200
    assert len(new_code) == 10 and new_code.isdigit() and new_code != SENIOR_CODE
    assert logged_in(senior).get(CODE).json() == {"code": new_code}
    # 연결된 보호자와 승인 대기 요청은 그대로
    assert Guardianship.objects.filter(pk=link.pk, approved=True).exists()
    assert Guardianship.objects.filter(approved=False).count() == 1
    # 이전 코드로는 요청할 수 없고 새 코드로는 된다.
    g3 = logged_in(make_guardian("g3"))
    assert request_link(g3).status_code == 400
    assert request_link(g3, code=new_code).status_code == 201


def test_only_senior_gets_code(client, make_guardian):
    assert client.get(CODE).status_code == 401
    assert client.post(CODE).status_code in (401, 403)
    guardian = logged_in(make_guardian("g1"))
    assert guardian.get(CODE).status_code == 403
    assert guardian.post(CODE).status_code == 403


# 요청


def test_request_waits_for_approval(senior, make_guardian):
    guardian = logged_in(make_guardian("g1"))
    response = request_link(guardian)
    assert response.status_code == 201
    link = response.json()["link"]
    assert (link["name"], link["relation"], link["level"], link["approved"], link["linked_at"]) == (
        SENIOR_NAME,
        "딸",
        None,
        False,
        None,
    )
    # 승인 전에는 연결되지 않은 것으로 본다.
    assert guardian.get(ME).json()["linked_senior"] is None
    assert guardian.get(ME).json()["waiting_count"] == 1
    assert logged_in(senior).get(ME).json()["guardian_count"] == 0
    assert guardian.get(LINKS).json()["seniors"][0]["approved"] is False


@pytest.mark.parametrize(
    "fields",
    [
        {"code": "0000000000"},
        {"senior_name": "김철수"},
        {"code": ""},
        {"code": 1234567890},
        {"senior_name": ""},
    ],
)
def test_wrong_name_or_code(senior, make_guardian, fields):
    payload = {"senior_name": SENIOR_NAME, "code": SENIOR_CODE, "relation": "딸", **fields}
    response = logged_in(make_guardian("g1")).post(LINKS, payload, content_type="application/json")
    assert response.status_code == 400
    assert not Guardianship.objects.exists()


def test_wrong_name_and_wrong_code_look_the_same(senior, make_guardian):
    guardian = logged_in(make_guardian("g1"))
    assert request_link(guardian, senior_name="김철수").json() == request_link(guardian, code="0000000000").json()


@pytest.mark.parametrize("relation", ["", "  ", "가" * 21])
def test_relation_required_up_to_20(senior, make_guardian, relation):
    assert request_link(logged_in(make_guardian("g1")), relation=relation).status_code == 400


def test_same_pair_requests_once(senior, make_guardian):
    guardian = logged_in(make_guardian("g1"))
    assert request_link(guardian).status_code == 201
    assert request_link(guardian).status_code == 400
    assert Guardianship.objects.count() == 1


def test_only_guardian_requests(client, senior):
    assert request_link(client).status_code == 401
    assert request_link(logged_in(senior)).status_code == 403


# 승인 · 거절


def test_approve_links_first_as_primary_then_general(senior, linked):
    first, second = linked("g1"), linked("g2")
    assert (first.level, first.approved) == ("primary", True)
    assert first.linked_at
    assert second.level == "general"
    assert logged_in(senior).get(ME).json()["guardian_count"] == 2
    me = logged_in(first.guardian).get(ME).json()
    assert (me["linked_senior"], me["waiting_count"]) == ({"name": SENIOR_NAME}, 0)


def test_senior_lists_requests_and_guardians(senior, linked, make_guardian):
    linked("g1")
    request_link(logged_in(make_guardian("g2")), relation="아들")
    rows = logged_in(senior).get(LINKS).json()["guardians"]
    assert [(r["name"], r["relation"], r["level"], r["approved"]) for r in rows] == [
        ("g1", "딸", "primary", True),
        ("g2", "아들", None, False),
    ]


def test_reject_deletes_request(senior, make_guardian):
    guardian = logged_in(make_guardian("g1"))
    link_id = request_link(guardian).json()["link"]["link_id"]
    assert remove(logged_in(senior), link_id).status_code == 200
    assert not Guardianship.objects.exists()
    # 거절된 뒤에는 다시 요청할 수 있다.
    assert request_link(guardian).status_code == 201


def test_only_the_senior_approves(senior, make_guardian, make_senior):
    guardian = logged_in(make_guardian("g1"))
    link_id = request_link(guardian).json()["link"]["link_id"]
    assert approve(guardian, link_id).status_code == 403
    assert approve(logged_in(make_senior(2)), link_id).status_code == 404
    assert approve(Client(), link_id).status_code == 401
    assert not Guardianship.objects.get().approved


def test_approve_twice(senior, linked):
    link = linked("g1")
    assert approve(logged_in(senior), link.link_id).status_code == 400


def test_up_to_three_guardians(senior, linked, make_guardian):
    for name in ("g1", "g2", "g3"):
        linked(name)
    assert levels(senior) == {"g1": "primary", "g2": "general", "g3": "general"}
    response = request_link(logged_in(make_guardian("g4")))
    assert response.status_code == 400
    assert "3명" in response.json()["detail"]


def test_pending_requests_checked_again_on_approve(senior, make_guardian):
    """요청은 승인된 인원만 세고, 넘치는 요청은 승인할 때 막는다."""
    link_ids = [request_link(logged_in(make_guardian(f"g{n}"))).json()["link"]["link_id"] for n in range(1, 5)]
    client = logged_in(senior)
    for link_id in link_ids[:3]:
        assert approve(client, link_id).status_code == 200
    response = approve(client, link_ids[3])
    assert response.status_code == 400
    assert "3명" in response.json()["detail"]


def test_guardian_links_up_to_five_seniors(make_senior, make_guardian):
    guardian_user = make_guardian("g1")
    guardian = logged_in(guardian_user)
    for n in range(1, 6):
        senior = make_senior(n)
        link_id = request_link(guardian, code=f"{n:010d}", senior_name=f"사용자{n}").json()["link"]["link_id"]
        assert approve(logged_in(senior), link_id).status_code == 200
    make_senior(6)
    response = request_link(guardian, code=f"{6:010d}", senior_name="사용자6")
    assert response.status_code == 400
    assert "5명" in response.json()["detail"]
    assert len(guardian.get(LINKS).json()["seniors"]) == 5


# 주보호자 변경


def test_senior_changes_primary(senior, linked):
    first, second = linked("g1"), linked("g2")
    response = make_primary(logged_in(senior), second.link_id)
    assert response.status_code == 200
    assert response.json()["link"]["level"] == "primary"
    assert levels(senior) == {"g1": "general", "g2": "primary"}
    # 이미 주보호자면 그대로
    assert make_primary(logged_in(senior), second.link_id).status_code == 200
    assert levels(senior) == {"g1": "general", "g2": "primary"}


def test_pending_cannot_be_primary(senior, make_guardian):
    link_id = request_link(logged_in(make_guardian("g1"))).json()["link"]["link_id"]
    assert make_primary(logged_in(senior), link_id).status_code == 400


def test_only_the_senior_changes_primary(senior, linked, make_senior):
    first, second = linked("g1"), linked("g2")
    assert make_primary(logged_in(second.guardian), second.link_id).status_code == 403
    assert make_primary(logged_in(make_senior(2)), second.link_id).status_code == 404
    assert levels(senior) == {"g1": "primary", "g2": "general"}


# 연결 해제 · 요청 취소


def test_guardian_cancels_request(senior, make_guardian):
    guardian = logged_in(make_guardian("g1"))
    link_id = request_link(guardian).json()["link"]["link_id"]
    assert remove(guardian, link_id).status_code == 200
    assert not Guardianship.objects.exists()


def test_removing_primary_promotes_earliest(senior, linked):
    first, second, third = linked("g1"), linked("g2"), linked("g3")
    assert remove(logged_in(senior), first.link_id).status_code == 200
    assert levels(senior) == {"g2": "primary", "g3": "general"}
    # 보호자가 스스로 끊어도 같다.
    assert remove(logged_in(second.guardian), second.link_id).status_code == 200
    assert levels(senior) == {"g3": "primary"}


def test_removing_primary_skips_pending(senior, linked, make_guardian):
    first = linked("g1")
    request_link(logged_in(make_guardian("g2")))
    remove(logged_in(senior), first.link_id)
    assert levels(senior) == {"g2": None}
    # 다음에 승인되는 보호자가 주보호자
    link_id = Guardianship.objects.get().link_id
    approve(logged_in(senior), link_id)
    assert levels(senior) == {"g2": "primary"}


def test_cannot_remove_others_link(senior, linked, make_guardian, make_senior):
    link = linked("g1")
    assert remove(logged_in(make_guardian("g2")), link.link_id).status_code == 404
    assert remove(logged_in(make_senior(2)), link.link_id).status_code == 404
    assert remove(Client(), link.link_id).status_code == 401
    assert Guardianship.objects.exists()
