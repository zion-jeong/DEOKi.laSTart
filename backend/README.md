# backend
- server/: Django 메인 서버 (앱 API·회원·PostgreSQL·웹 푸시 알림, CGM 연동)
- gateway/: FastAPI 디바이스 게이트웨이 (AI BOX WebSocket 이벤트 수신·명령 검증·전달)


## server 실행 (Windows PowerShell)
사전 준비: Python 3.14, PostgreSQL, 저장소 루트의 `.env` (`.env.example`을 복사해 값 입력)

```powershell
cd backend/server
py -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
.venv\Scripts\python manage.py migrate
.venv\Scripts\python manage.py createsuperuser
.venv\Scripts\python manage.py runserver
```

테스트: `.venv\Scripts\python -m pytest` (DB 사용자에게 `CREATEDB` 권한 필요)

## 덱스콤 샌드박스 혈당 받아오기
1. developer.dexcom.com에서 앱을 만들고 Redirect URI에 `http://localhost:8000/api/cgm/dexcom/callback/` 등록
2. `.env`의 `DEXCOM_CLIENT_ID`, `DEXCOM_CLIENT_SECRET`, `DEXCOM_REDIRECT_URI` 입력 후 서버 재시작
3. `http://localhost:8000/api/cgm/dexcom/connect/` 접속 → 샌드박스 사용자 선택
4. `.venv\Scripts\python manage.py sync_dexcom --days 1` (최대 30일)
5. 결과 확인: `http://localhost:8000/admin/`의 "혈당 기록"

## 혈당 조회 API (프론트엔드용)
`GET /api/glucose/readings/`: 로그인한 본인의 혈당 기록을 최신순으로 반환. 세션 쿠키로 로그인 확인.

| 쿼리 | 뜻 | 기본값 |
|---|---|---|
| `start` | 이 시각부터 (포함) | 제한 없음 |
| `end` | 이 시각 전까지 (미포함) | 제한 없음 |
| `limit` | 최대 건수 (1~8640) | 288 (5분 간격 하루치) |

시각은 `2026-12-16T00:00:00Z`처럼 시간대를 포함. `+09:00`을 쓰면 `+`를 `%2B`로 인코딩.

```json
{
  "readings": [
    {
      "measured_at": "2026-12-16T07:30:00Z",
      "value_mg_dl": 120,
      "status": "ok",
      "trend": "flat",
      "trend_rate": 0.1,
      "source": "dexcom_sandbox"
    }
  ],
  "has_more": false
}
```

- `measured_at`은 UTC. 화면에서 한국 시각으로 바꿔 표시
- `value_mg_dl`은 측정 범위를 벗어나면 `null`일 수 있음 (`status`로 구분)
- `has_more`가 `true`면 조건에 맞는 기록이 더 있음. `limit`을 늘리거나 기간을 나눠 요청
- 오류: 로그인 안 함 `401`, 쿼리 값 오류 `400` (`{"detail": "..."}`)

덱스콤 주소는 샌드박스로 고정되어 실제 환자 데이터에는 연결되지 않음.
