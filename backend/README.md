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

## CGM 토큰 암호화 키
덱스콤 토큰은 암호화해서 DB에 저장함. 아래 명령으로 만든 값을 `.env`의 `TOKEN_ENCRYPTION_KEYS`에 넣은 뒤 `migrate`를 실행하면 이미 저장된 토큰도 암호화됨.

```powershell
.venv\Scripts\python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

- 키는 GitHub에 올리지 않음. 잃어버리면 덱스콤을 다시 연결해야 함
- 키를 바꿀 때는 `새키,옛키`처럼 새 키를 앞에 적음. 모든 사용자의 토큰이 갱신된 뒤 옛 키를 지움

## 덱스콤 샌드박스 혈당 받아오기
1. developer.dexcom.com에서 앱을 만들고 Redirect URI에 `http://localhost:8000/api/cgm/dexcom/callback/` 등록
2. `.env`의 `DEXCOM_CLIENT_ID`, `DEXCOM_CLIENT_SECRET`, `DEXCOM_REDIRECT_URI` 입력 후 서버 재시작
3. `http://localhost:8000/api/cgm/dexcom/connect/` 접속 → 샌드박스 사용자 선택
4. `.venv\Scripts\python manage.py sync_dexcom --days 1` (최대 30일)
5. 결과 확인: `http://localhost:8000/admin/`의 "혈당 기록"

## 로그인 API (프론트엔드용)
세션 쿠키 방식. 로그인하면 브라우저가 쿠키를 자동으로 보내므로 토큰을 따로 저장하지 않음.

| 요청 | 하는 일 | 응답 |
|---|---|---|
| `GET /api/auth/me/` | 현재 로그인한 회원 확인, CSRF 쿠키 발급 | `200` 회원 정보 / `401` 로그인 안 함 |
| `POST /api/auth/login/` | 로그인. 본문 `{"username": "...", "password": "..."}` (JSON) | `200` 회원 정보 / `400` 입력 누락 / `401` 아이디·비밀번호 틀림 / `429` 시도 너무 많음 |
| `POST /api/auth/logout/` | 로그아웃 | `200` |

회원 정보: `{"id": 1, "username": "senior1", "role": "senior", "name": "김영희", "guardian_count": 0}`.
`role`은 `senior`(당사자), `guardian`(보호자), `care_worker`(요양보호사), 빈 문자열(역할 없는 관리자).
당사자는 `guardian_count`(연결된 보호자 수), 보호자·요양보호사는 `linked_senior`(`{"name": "..."}` 또는 `null`)가 붙음.
`name`이 비어 있으면 관리자 화면의 성·이름, 그것도 없으면 아이디를 보냄.

**순서:** 앱을 열 때 `me/`를 먼저 호출하고, `401`이면 로그인 화면을 보여줌.
`POST` 요청에는 `csrftoken` 쿠키 값을 `X-CSRFToken` 헤더로 보냄. 없거나 틀리면 `403`.
로그인하면 값이 바뀌므로 저장해 두지 말고 매번 쿠키에서 읽음.

```js
const csrfToken = () => document.cookie.match(/(?:^|; )csrftoken=([^;]+)/)?.[1] ?? "";

await fetch("/api/auth/me/"); // 앱 시작 시 1회
const response = await fetch("/api/auth/login/", {
  method: "POST",
  headers: { "Content-Type": "application/json", "X-CSRFToken": csrfToken() },
  body: JSON.stringify({ username, password }),
});
```

개발할 때는 Vite 프록시로 `/api`를 Django에 넘김. `changeOrigin`을 켜면 CSRF 검사에서 `403`이 나므로 꼭 `false`로 둠.

```js
// vite.config.js
server: { proxy: { "/api": { target: "http://127.0.0.1:8000", changeOrigin: false } } }
```

같은 주소에서 같은 아이디로 10번 틀리면 첫 실패부터 5분이 지날 때까지 막힘. 관리자 화면 로그인과 횟수를 함께 셈. 횟수는 서버 프로세스 메모리에 저장하므로 프로세스를 늘리려면 공용 캐시가 필요.

## 회원가입·보호자 연결·혈당측정기 API (프론트엔드용)
주고받는 모양은 frontend/README.md "서버 API" 표와 같음. 실패하면 화면에 보여줄 `detail` 문구와 함께 `400`(입력 틀림), `401`(로그인 안 함), `403`(역할이 다름), `404`(없음).

| 요청 | 하는 일 |
|---|---|
| `POST /api/auth/signup/` | 가입하고 바로 로그인. 당사자는 보호자 연결 코드도 만듦. 아이디·비밀번호·휴대폰 규칙은 앱 화면(`frontend/src/pages/auth/validate.js`)과 같음 |
| `GET /api/auth/username-check/?username=` | 아이디를 쓸 수 있는지 `{"available": true}` |
| `POST /api/auth/find-username/` | 이름·휴대폰이 맞으면 가린 아이디(`you*******`)와 가입일 |
| `POST /api/auth/password-reset/verify/` | 아이디·이름·휴대폰이 맞으면 `token` (15분, 한 번만 사용) |
| `POST /api/auth/password-reset/` | `token`과 새 비밀번호로 변경. 다른 기기의 로그인은 풀림 |
| `GET` · `POST /api/links/code/` | 당사자의 6자리 연결 코드 (24시간). `POST`는 새 코드로 바꿈 |
| `POST /api/links/` | 보호자·요양보호사가 코드로 연결. 당사자 1명에 보호자 최대 2명, 다른 당사자와 연결돼 있었으면 옮김 |
| `GET` · `PATCH /api/cgm/sensor/` | 지금 쓰는 혈당측정기 (없으면 `null`). `PATCH`는 붙인 날만 바꿈 (최근 쓸 수 있는 기간 안) |

- 휴대폰 번호는 숫자만 저장하고 비교함 (`010-1234-5678`로 보내도 됨)
- 혈당측정기는 앱에 등록 화면이 없어 관리자 화면(혈당측정기)에서 등록
- **시범 단계 주의:** 아이디 찾기·비밀번호 찾기·연결 코드 입력에 시도 횟수 제한이 없고, 비밀번호 찾기는 이름·휴대폰만으로 본인을 확인함. 실제 사용자를 받기 전에 문자·이메일 인증과 시도 제한을 넣어야 함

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
