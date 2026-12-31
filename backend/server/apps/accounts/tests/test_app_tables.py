"""앱 화면용 표: 건강 정보 · 알림 설정 · 보호자별 알림 설정."""

import pytest
from django.db import IntegrityError, transaction

from apps.accounts.models import AlertSetting, CareAlertSetting, Guardianship, HealthInfo

pytestmark = pytest.mark.django_db


@pytest.fixture
def senior(django_user_model):
    return django_user_model.objects.create_user("senior", password="x", role="senior", name="김영희")


def broken(make):
    """DB 제약 위반이면 True."""
    try:
        with transaction.atomic():
            make()
    except IntegrityError:
        return True
    return False


def test_health_defaults_and_one_per_member(senior):
    health = HealthInfo.objects.create(member=senior, height_cm=158, weight_kg=56, diabetes_type="type2")
    assert (health.very_low, health.target_low, health.target_high, health.very_high) == (54, 70, 180, 250)
    assert broken(lambda: HealthInfo.objects.create(member=senior, height_cm=160, weight_kg=60, diabetes_type="none"))


def test_health_rejects_unknown_type_and_crossed_ranges(senior):
    assert broken(lambda: HealthInfo.objects.create(member=senior, height_cm=1, weight_kg=1, diabetes_type="x"))
    assert broken(
        lambda: HealthInfo.objects.create(
            member=senior, height_cm=1, weight_kg=1, diabetes_type="type2", target_low=200
        )
    )


def test_alert_setting_defaults_and_volume_range(senior):
    setting = AlertSetting.objects.create(member=senior)
    assert (setting.mute, setting.volume, setting.night_off) == (False, 1, False)
    assert (setting.schedule_alarm, setting.measure_alarm) == (True, False)
    setting.delete()
    assert broken(lambda: AlertSetting.objects.create(member=senior, volume=3))


def test_care_alert_setting_follows_link(senior, django_user_model):
    guardian = django_user_model.objects.create_user("g1", password="x", role="guardian")
    link = Guardianship.objects.create(senior=senior, guardian=guardian, relation="딸", approved=True)
    setting = CareAlertSetting.objects.create(link=link)
    assert (setting.glucose_alert, setting.hospital_alert, setting.missed_alert) == (True, True, True)
    link.delete()
    assert not CareAlertSetting.objects.exists()
