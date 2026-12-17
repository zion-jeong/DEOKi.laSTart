from datetime import timedelta

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.db import transaction
from django.utils import timezone

from integrations.cgm.dexcom_sandbox.client import DexcomClient

from .models import CgmConnection, CgmSource, GlucoseReading

SOURCE = CgmSource.DEXCOM_SANDBOX
# 요청 도중 만료되지 않도록 조금 일찍 갱신한다.
EXPIRY_MARGIN = timedelta(minutes=5)


def dexcom_client():
    names = ("DEXCOM_CLIENT_ID", "DEXCOM_CLIENT_SECRET", "DEXCOM_REDIRECT_URI")
    missing = [name for name in names if not getattr(settings, name)]
    if missing:
        raise ImproperlyConfigured(f".env에 다음 값이 필요합니다: {', '.join(missing)}")
    return DexcomClient(*(getattr(settings, name) for name in names))


def _token_fields(tokens):
    return {
        "access_token": tokens.access_token,
        "refresh_token": tokens.refresh_token,
        "access_token_expires_at": timezone.now() + timedelta(seconds=tokens.expires_in),
    }


def connect_dexcom(user, code, client):
    tokens = client.exchange_code(code)
    # 키를 잃어버려 옛 토큰을 못 풀어도 다시 연결할 수 있게 옛 토큰은 읽지 않는다.
    connections = CgmConnection.objects.defer("access_token", "refresh_token")
    connection, _ = connections.update_or_create(
        user=user, source=SOURCE, defaults=_token_fields(tokens)
    )
    return connection


def _valid_access_token(connection_id, client):
    """갱신 토큰은 1회용이라, 동시에 두 번 갱신하지 않도록 행을 잠근다."""
    with transaction.atomic():
        connection = CgmConnection.objects.select_for_update().get(pk=connection_id)
        if connection.access_token_expires_at <= timezone.now() + EXPIRY_MARGIN:
            for name, value in _token_fields(client.refresh(connection.refresh_token)).items():
                setattr(connection, name, value)
            connection.save()
        return connection.access_token


def sync_dexcom(connection, client, days=1):
    """데이터가 있는 마지막 시각부터 days일치를 받아 저장하고, 새로 저장한 건수를 돌려준다.

    샌드박스 데이터는 현재 시각까지 있다는 보장이 없어 dataRange를 기준으로 삼는다.
    """
    access_token = _valid_access_token(connection.pk, client)
    data_range = client.get_egv_range(access_token)
    created = 0
    if data_range:
        first, last = data_range
        end = last + timedelta(seconds=1)  # 종료 시각은 조회에 포함되지 않는다.
        start = max(first, end - timedelta(days=days))
        created = _save_readings(connection.user, client.get_egvs(access_token, start, end))
    CgmConnection.objects.filter(pk=connection.pk).update(last_synced_at=timezone.now())
    return created


def _save_readings(user, egvs):
    existing = set(
        GlucoseReading.objects.filter(
            user=user, source=SOURCE, external_id__in=[egv.record_id for egv in egvs]
        ).values_list("external_id", flat=True)
    )
    new = {
        egv.record_id: GlucoseReading(
            user=user,
            source=SOURCE,
            external_id=egv.record_id,
            measured_at=egv.measured_at,
            value_mg_dl=egv.value,
            status=egv.status,
            trend=egv.trend,
            trend_rate=egv.trend_rate,
        )
        for egv in egvs
        if egv.record_id not in existing
    }
    GlucoseReading.objects.bulk_create(new.values(), ignore_conflicts=True, batch_size=1000)
    return len(new)
