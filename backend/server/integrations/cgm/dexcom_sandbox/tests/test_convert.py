from datetime import UTC, datetime

from integrations.cgm.dexcom_sandbox.client import Egv
from integrations.cgm.dexcom_sandbox.convert import to_record
from integrations.cgm.records import OUT_HIGH, OUT_LOW, CgmRecord

AT = datetime(2026, 1, 10, tzinfo=UTC)
TRANSMITTER = "da22f0e7553960ec" + "0" * 48  # 샌드박스는 64자 해시


def egv(value, status="ok", transmitter=TRANSMITTER):
    return Egv("r1", AT, value, status, "flat", 0.1, transmitter)


def test_number_keeps_value():
    assert to_record(egv(120)) == CgmRecord(AT, 120, None, "DA22F0E7553960EC")


def test_out_of_range_marks():
    assert to_record(egv(None, "low")).out_of_range == OUT_LOW
    assert to_record(egv(None, "high")).out_of_range == OUT_HIGH
    assert to_record(egv(None, "unknown")).out_of_range is None


def test_trend_is_dropped_and_missing_serial_is_blank():
    record = to_record(egv(99, transmitter=""))
    assert record.serial_no == ""
    assert not hasattr(record, "trend")
