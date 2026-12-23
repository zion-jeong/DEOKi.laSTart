# 케어센스 에어 연동 (아직 없음)

실제 서비스는 아이센스 케어센스 에어 연동을 가정한다. 데이터 형식·연동 방법이 확인되지 않아 코드는 만들지 않았다. **추측해서 만들지 않는다.**

## 형식이 확인되면 만들 것
1. `client.py`: 케어센스 에어에서 기록을 받아오는 부분 (DB를 모르는 순수 통신 계층, `dexcom_sandbox/client.py` 참고)
2. `convert.py`: 받아온 기록 → `integrations/cgm/records.py`의 `CgmRecord`로 바꾸기
   - 측정 범위(40~500 mg/dL) 밖이면 `value_mg_dl=None`, `out_of_range="low"` 또는 `"high"`
   - 측정기 일련번호는 `serial_no`
3. `apps/glucose/services.py`: 덱스콤의 `fetch_dexcom` · `latest_dexcom`처럼 `CgmRecord` 목록을 돌려주는 함수를 추가하고, 저장은 `save_cgm_records` · `register_sensor_from`을 그대로 쓴다

저장 · 구간 판정(`apps/glucose/levels.py`) · 화면은 바꾸지 않아도 된다.
