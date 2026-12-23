"""덕이 서버가 저장하는 혈당 측정기 기록의 공통 형식.

측정기 회사의 형식이 아니라 glucose_glucosereading 표에 맞춘 우리 형식이다.
측정기마다 변환기(예: dexcom_sandbox/convert.py)가 받아온 데이터를 이 형식으로 바꾸고,
저장 코드(apps/glucose/services.py)는 이 형식만 받는다. 측정기를 바꿀 때는 변환기만 새로 만든다.
"""

from dataclasses import dataclass
from datetime import datetime

# 측정 범위 밖이라 숫자가 없을 때 측정기가 주는 표시 (apps/glucose/levels.py와 같은 값)
OUT_LOW = "low"
OUT_HIGH = "high"


@dataclass(frozen=True)
class CgmRecord:
    measured_at: datetime  # 측정 시각 (시간대 포함)
    value_mg_dl: int | None  # 혈당 mg/dL. 측정 범위 밖이면 None
    out_of_range: str | None = None  # value_mg_dl이 None일 때 OUT_LOW / OUT_HIGH
    serial_no: str = ""  # 측정기 일련번호. 모르면 빈값
