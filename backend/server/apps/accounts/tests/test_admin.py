import pytest
from django.urls import reverse

pytestmark = pytest.mark.django_db


def test_admin_account_has_no_role_and_a_number(admin_user, fresh_member_numbers, django_user_model):
    admin = django_user_model.objects.create_superuser("siu", password="pw", phone="01000000000")
    assert (admin.role, admin.is_staff, admin.member_id[0]) == (None, True, "A")


def test_member_admin_pages_open(admin_client, django_user_model):
    member = django_user_model.objects.create_user("senior", password="x", role="senior")
    for url in (
        reverse("admin:accounts_user_changelist"),
        reverse("admin:accounts_user_add"),
        reverse("admin:accounts_user_change", args=[member.pk]),
        reverse("admin:accounts_guardianship_changelist"),
        reverse("admin:events_event_changelist"),
        reverse("admin:alerts_alert_changelist"),
        reverse("admin:glucose_cgmsensor_changelist"),
        reverse("admin:glucose_glucosereading_changelist"),
    ):
        assert admin_client.get(url).status_code == 200, url


def test_admin_can_block_member(admin_client, django_user_model):
    member = django_user_model.objects.create_user("senior", password="x", role="senior", phone="01011112222")
    url = reverse("admin:accounts_user_change", args=[member.pk])
    response = admin_client.post(
        url,
        {"username": "senior", "role": "senior", "name": "senior", "gender": "male", "phone": "01011112222"},
    )
    assert response.status_code == 302, response.content.decode()[:500]
    member.refresh_from_db()
    assert member.is_active is False  # 체크박스를 비워 보내면 막힘


def test_member_cannot_open_admin(client, django_user_model):
    member = django_user_model.objects.create_user("senior", password="x", role="senior")
    client.force_login(member)
    assert client.get(reverse("admin:index")).status_code == 302
