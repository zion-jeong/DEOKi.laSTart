"""혈당 구간 판정 (순수 함수). 단위 mg/dL.

국제 합의 Time in Range 5구간 (Battelino 외, Diabetes Care 2019;42:1593-1603)
+ 측정 범위(케어센스 에어 40~500) 밖이라 숫자가 없는 기록 2개.
"""

# 측정 범위 밖 표시: 측정기가 숫자 대신 주는 값
OUT_LOW = "low"
OUT_HIGH = "high"


def level_for(value, out_of_range=None):
    """혈당 구간 값(GlucoseReading.Level). 판정할 수 없으면 None.

    value: 혈당(mg/dL). 측정 범위 밖이면 None
    out_of_range: value가 None일 때 측정기가 준 표시 ("low" / "high")
    """
    if value is None:
        return {OUT_LOW: "out_low", OUT_HIGH: "out_high"}.get(out_of_range)
    if value > 250:
        return "very_high"
    if value > 180:
        return "high"
    if value >= 70:
        return "target"
    if value >= 54:
        return "low"
    return "very_low"
