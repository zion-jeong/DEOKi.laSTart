from datetime import timedelta

import pytest
from django.test import Client
from django.urls import reverse
from django.utils import timezone

from apps.accounts.models import Guardianship, LinkCode

pytestmark = pytest.mark.django_db
CODE = reverse("links:code")
LINK = reverse("links:link")
ME = reverse("auth:me")


def logged_in(user):
    client = Client()
    client.force_login(user)
    return client


def link(client, code):
    return client.post(LINK, {"code": code}, content_type="application/json")


@pytest.fixture
def senior(django_user_model):
    return django_user_model.objects.create_user("senior1", password="x", role="senior", name="김영희")


@pytest.fixture
def make_guardian(django_user_model):
    def make(username, role="guardian"):
        return django_user_model.objects.create_user(username, password="x", role=role, name=username)

    return make


def test_senior_gets_same_code_until_renewed(senior):
    client = logged_in(senior)
    first = client.get(CODE).json()
    assert len(first["code"]) == 6 and first["code"].isdigit()
    left = timezone.datetime.fromisoformat(first["expires_at"]) - timezone.now()
    assert timedelta(hours=23) < left <= timedelta(hours=24)
    assert client.get(CODE).json() == first

    renewed = client.post(CODE).json()
    assert LinkCode.objects.get(senior=senior).code == renewed["code"]


def test_expired_code_is_replaced(senior):
    LinkCode.objects.create(senior=senior, code="111111", expires_at=timezone.now() - timedelta(seconds=1))
    logged_in(senior).get(CODE)
    assert LinkCode.objects.get(senior=senior).expires_at > timezone.now()


def test_only_senior_gets_code(client, make_guardian):
    assert client.get(CODE).status_code == 401
    assert logged_in(make_guardian("g1")).get(CODE).status_code == 403


def test_guardian_links_with_code(senior, make_guardian):
    code = logged_in(senior).get(CODE).json()["code"]
    guardian = logged_in(make_guardian("g1"))
    assert guardian.get(ME).json()["linked_senior"] is None

    response = link(guardian, code)
    assert response.status_code == 200
    assert response.json() == {"senior": {"name": "김영희"}}
    assert guardian.get(ME).json()["linked_senior"] == {"name": "김영희"}
    assert logged_in(senior).get(ME).json()["guardian_count"] == 1
    # 같은 코드로 다시 연결해도 그대로다.
    assert link(guardian, code).status_code == 200
    assert Guardianship.objects.count() == 1


def test_care_worker_can_link(senior, make_guardian):
    code = logged_in(senior).get(CODE).json()["code"]
    assert link(logged_in(make_guardian("care1", role="care_worker")), code).status_code == 200


def test_at_most_two_guardians(senior, make_guardian):
    code = logged_in(senior).get(CODE).json()["code"]
    assert link(logged_in(make_guardian("g1")), code).status_code == 200
    assert link(logged_in(make_guardian("g2")), code).status_code == 200
    response = link(logged_in(make_guardian("g3")), code)
    assert response.status_code == 400
    assert "2명" in response.json()["detail"]


def test_wrong_expired_or_old_code(senior, make_guardian):
    guardian = logged_in(make_guardian("g1"))
    senior_client = logged_in(senior)
    old = senior_client.get(CODE).json()["code"]
    new = senior_client.post(CODE).json()["code"]
    if old != new:
        assert link(guardian, old).status_code == 400
    assert link(guardian, "000000" if new != "000000" else "999999").status_code == 400
    assert link(guardian, 123456).status_code == 400
    LinkCode.objects.update(expires_at=timezone.now() - timedelta(seconds=1))
    assert link(guardian, new).status_code == 400
    assert not Guardianship.objects.exists()


def test_guardian_moves_to_another_senior(senior, make_guardian, django_user_model):
    other = django_user_model.objects.create_user("senior2", password="x", role="senior", name="박순자")
    guardian = logged_in(make_guardian("g1"))
    link(guardian, logged_in(senior).get(CODE).json()["code"])
    response = link(guardian, logged_in(other).get(CODE).json()["code"])
    assert response.json() == {"senior": {"name": "박순자"}}
    assert logged_in(senior).get(ME).json()["guardian_count"] == 0


def test_only_caregiver_links(client, senior):
    code = logged_in(senior).get(CODE).json()["code"]
    assert link(client, code).status_code == 401
    assert link(logged_in(senior), code).status_code == 403
