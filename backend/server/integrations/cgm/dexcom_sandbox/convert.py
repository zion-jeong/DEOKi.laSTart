"""시연용 변환기: 덱스콤 샌드박스 기록(Egv) → 덕이 공통 기록(CgmRecord).

케어센스 에어의 실제 형식은 확인되지 않아, 덱스콤 데이터를 우리 공통 형식으로만 바꾼다.
"""

from ..records import OUT_HIGH, OUT_LOW, CgmRecord

# 덱스콤 송신기 번호(64자 해시)를 일련번호 칸(50자)에 맞게 줄인다. 케어센스 실제 형식이 아니다.
DEMO_SERIAL_LENGTH = 16
# 덱스콤은 측정 범위 밖이면 숫자 없이 status "low" · "high"를 준다.
STATUS_TO_OUT_OF_RANGE = {"low": OUT_LOW, "high": OUT_HIGH}


def demo_serial(transmitter_id):
    return transmitter_id[:DEMO_SERIAL_LENGTH].upper()


def to_record(egv):
    return CgmRecord(
        measured_at=egv.measured_at,
        value_mg_dl=egv.value,
        out_of_range=None if egv.value is not None else STATUS_TO_OUT_OF_RANGE.get(egv.status),
        serial_no=demo_serial(egv.transmitter_id) if egv.transmitter_id else "",
    )


def to_records(egvs):
    return [to_record(egv) for egv in egvs]
