import logging
from datetime import timedelta

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.db import transaction
from django.utils import timezone

from integrations.cgm.dexcom_sandbox.client import DexcomClient
from integrations.cgm.dexcom_sandbox.convert import to_records

from apps.alerts.services import glucose_alerts

from .levels import level_for
from .models import CgmConnection, CgmSensor, CgmSource, GlucoseReading

logger = logging.getLogger(__name__)
SOURCE = CgmSource.DEXCOM_SANDBOX
# 요청 도중 만료되지 않도록 조금 일찍 갱신한다.
EXPIRY_MARGIN = timedelta(minutes=5)
# 일련번호를 찾을 때 볼 최근 구간 (측정기는 5분마다 1건)
SERIAL_LOOKBACK = timedelta(hours=1)


class NoCgmConnection(Exception):
    """측정기 데이터 연동(시연: 덱스콤 계정 연결)이 아직 없다."""


class NoSensorData(Exception):
    """연동은 됐지만 일련번호를 알 수 있는 최근 기록이 없다."""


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


# ── 덱스콤 샌드박스(시연)에서 받아오기: 공통 기록(CgmRecord) 목록을 돌려준다 ──
# 케어센스 에어를 붙일 때는 이 두 함수와 같은 일을 하는 함수를 만들고, 아래 저장 함수는 그대로 쓴다.


def fetch_dexcom(connection, client, days=1):
    """데이터가 있는 마지막 시각부터 days일치 기록.

    샌드박스 데이터는 현재 시각까지 있다는 보장이 없어 dataRange를 기준으로 삼는다.
    """
    access_token = _valid_access_token(connection.pk, client)
    data_range = client.get_egv_range(access_token)
    if not data_range:
        return []
    first, last = data_range
    end = last + timedelta(seconds=1)  # 종료 시각은 조회에 포함되지 않는다.
    start = max(first, end - timedelta(days=days))
    return to_records(client.get_egvs(access_token, start, end))


def latest_dexcom(connection, client):
    """일련번호를 찾을 최근 기록 (마지막 기록부터 SERIAL_LOOKBACK 동안)."""
    access_token = _valid_access_token(connection.pk, client)
    data_range = client.get_egv_range(access_token)
    if not data_range:
        return []
    last = data_range[1]
    return to_records(client.get_egvs(access_token, last - SERIAL_LOOKBACK, last + timedelta(seconds=1)))


def sync_dexcom(connection, client, days=1):
    """덱스콤 기록을 받아 저장하고, 새로 저장한 건수를 돌려준다."""
    created = save_cgm_records(connection.user, fetch_dexcom(connection, client, days))
    CgmConnection.objects.filter(pk=connection.pk).update(last_synced_at=timezone.now())
    return created


def register_sensor(user, client):
    """연동된 측정기(시연: 덱스콤)의 일련번호를 받아 등록한다."""
    connection = CgmConnection.objects.filter(user=user, source=SOURCE).first()
    if connection is None:
        raise NoCgmConnection
    return register_sensor_from(user, latest_dexcom(connection, client))


# ── 저장: 측정기 종류와 상관없이 공통 기록만 다룬다 ──


def register_sensor_from(user, records):
    """최근 기록 중 일련번호가 있는 가장 최근 기록으로 측정기를 등록한다. 이미 있으면 새 측정기로 바꾼다.

    연동된 날은 오늘, 사용 기간은 최대 기간으로 다시 시작한다.
    """
    latest = max((r for r in records if r.serial_no), key=lambda r: r.measured_at, default=None)
    if latest is None:
        raise NoSensorData
    sensor, _ = CgmSensor.objects.update_or_create(
        member=user,
        defaults={
            "sensor_name": CgmSensor.CARESENS_AIR,
            "serial_no": latest.serial_no,
            "connected_on": timezone.localdate(),
            "wear_days": CgmSensor.MAX_WEAR_DAYS,
            "connected": True,
            "last_received_at": latest.measured_at,
        },
    )
    return sensor


def save_cgm_records(member, records):
    """측정기 기록 저장. 같은 측정 시각은 한 번만 저장하고, 새로 저장한 건수를 돌려준다.

    측정 범위 밖이면 숫자 없이 out_low · out_high로 저장한다.
    마지막 수신 시각 = 측정기가 보낸 가장 최근 기록의 측정 시각.
    """
    if not records:
        return 0
    existing = set(
        GlucoseReading.objects.filter(
            member=member,
            reading_source=GlucoseReading.Source.CGM,
            measured_at__in=[r.measured_at for r in records],
        ).values_list("measured_at", flat=True)
    )
    new = {}
    for record in records:
        if record.measured_at in existing or record.measured_at in new:
            continue
        level = level_for(record.value_mg_dl, record.out_of_range)
        if level is None:
            logger.warning("숫자도 범위 밖 표시도 없는 혈당 기록은 저장하지 않음: %s", record.measured_at.isoformat())
            continue
        new[record.measured_at] = GlucoseReading(
            member=member,
            reading_source=GlucoseReading.Source.CGM,
            measured_at=record.measured_at,
            value_mg_dl=record.value_mg_dl,
            glucose_level=level,
        )
    GlucoseReading.objects.bulk_create(new.values(), ignore_conflicts=True, batch_size=1000)
    CgmSensor.objects.filter(member=member).update(last_received_at=max(r.measured_at for r in records))
    if new:
        # bulk_create(ignore_conflicts)는 번호를 채워 주지 않아, 알림에 쓸 기록을 다시 읽는다.
        saved = GlucoseReading.objects.filter(
            member=member, reading_source=GlucoseReading.Source.CGM, measured_at__in=list(new)
        )
        glucose_alerts(member, list(saved))
    return len(new)
