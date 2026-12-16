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

주소는 샌드박스로 고정되어 실제 환자 데이터에는 연결되지 않음.
