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
4. `.venv\Scripts\python manage.py sync_cgm --days 1` (최대 30일. 배포 서버는 5분마다 자동 실행)
5. 결과 확인: `http://localhost:8000/admin/`의 "혈당 기록"

## 로그인 API (프론트엔드용)
세션 쿠키 방식. 로그인하면 브라우저가 쿠키를 자동으로 보내므로 토큰을 따로 저장하지 않음.

| 요청 | 하는 일 | 응답 |
|---|---|---|
| `GET /api/auth/me/` | 현재 로그인한 회원 확인, CSRF 쿠키 발급 | `200` 회원 정보 / `401` 로그인 안 함 |
| `POST /api/auth/login/` | 로그인. 본문 `{"username": "...", "password": "..."}` (JSON) | `200` 회원 정보 / `400` 입력 누락 / `401` 아이디·비밀번호 틀림 / `429` 시도 너무 많음 |
| `POST /api/auth/logout/` | 로그아웃 | `200` |

회원 정보: `{"member_id": "U0001", "username": "senior1", "role": "senior", "name": "김영희", "guardian_count": 0}`.
회원번호(`member_id`)는 사용자 `U0001`, 보호자 `G0001`, 관리자 `A0001`처럼 자동으로 만들어짐. 표·칸 이름은 docs/TABLE_SPEC.md.
`role`은 `senior`(사용자), `guardian`(보호자). 관리자 계정은 `null`이고 앱에서는 로그인하지 않음(관리자 화면 `/admin` 전용).
사용자는 `guardian_count`(승인된 보호자 수), 보호자는 `linked_senior`(`{"name": "..."}` 또는 `null`, 먼저 연결된 사용자)와 `waiting_count`(승인 기다리는 요청 수)가 붙음.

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
| `POST /api/auth/signup/` | 가입하고 바로 로그인. 역할별 필수값을 서버가 검사 (아래). 사용자는 바뀌지 않는 10자리 보호자연결코드를 받음. 아이디·비밀번호·휴대폰 규칙은 앱 화면(`frontend/src/pages/auth/validate.js`)과 같음 |
| `GET /api/auth/username-check/?username=` | 아이디를 쓸 수 있는지 `{"available": true}` |
| `POST /api/auth/find-username/` | 이름·휴대폰이 맞으면 가린 아이디(`you*******`)와 가입일 |
| `POST /api/auth/password-reset/verify/` | 아이디·이름·휴대폰이 맞으면 `token` (15분, 한 번만 사용) |
| `POST /api/auth/password-reset/` | `token`과 새 비밀번호로 변경. 다른 기기의 로그인은 풀림 |
| `GET` · `POST /api/links/code/` | 사용자의 보호자연결코드 `{"code": "1234567890"}` (10자리, 만료 없음). `POST`는 사용자가 원할 때 재발급 (이전 코드로는 새 요청 불가, 연결된 보호자·대기 요청은 그대로) |
| `GET /api/links/` | 내 연결 목록(승인 대기 포함). 사용자 `{"guardians": [...]}`, 보호자 `{"seniors": [...]}`. 한 줄 `{link_id, name(상대방), relation, level, approved, linked_at}` |
| `POST /api/links/` | 보호자가 `{"senior_name", "code", "relation"}`으로 연결 요청 (`201`). 이름·코드가 틀리면 같은 문구로 `400`. 같은 사용자에게는 한 번만 |
| `POST /api/links/<link_id>/approve/` | 사용자가 승인. 처음 승인된 보호자가 주보호자, 다음부터 일반보호자 |
| `POST /api/links/<link_id>/primary/` | 사용자가 주보호자 바꿈 (원래 주보호자는 일반보호자) |
| `DELETE /api/links/<link_id>/` | 거절(사용자)·요청 취소(보호자)·연결 해제(둘 다). 줄을 지움. 주보호자가 빠지면 남은 보호자 중 먼저 연결된 사람이 주보호자 |
| `GET` · `POST` · `PATCH /api/cgm/sensor/` | 지금 쓰는 혈당측정기 (없으면 `null`). `POST`는 연동된 측정기 등록·교체(일련번호는 측정기 데이터에서, 연동된 날은 오늘). 연동이 없으면 `409` → `/api/cgm/dexcom/connect/`로 보냄. `PATCH {"wear_days"}`는 사용 기간(1~15일)만 바꿈. 등록·변경은 사용자만 |

- 휴대폰 번호는 숫자만 저장하고 비교함 (`010-1234-5678`로 보내도 됨)
- 보호자 연결 인원: 사용자당 보호자 3명(주1·일반2), 보호자당 사용자 5명. 승인된 연결만 세고, 요청할 때와 승인할 때 모두 확인. 남의 연결 번호는 `404`
- 주보호자·일반보호자 권한 차이는 아직 없음 (주보호자 전용 기능이 생길 때 정함). 연결 요청 알림은 이상징후·알림 단계에서 추가
- 가입 본문 공통: `role`, `username`, `password`, `name`(20자 이하), `gender`(`male`·`female`), `phone`, `agreed`(`true`)
  - 사용자만: `birth_date`(`"1950-03-01"`), `health_agreed`(`true`). 보호자는 출생 정보를 받지 않음
  - `email`은 선택 (비우면 빈 값, 형식이 틀리면 400)
- **시범 단계 주의:** 아이디 찾기·비밀번호 찾기·연결 코드 입력에 시도 횟수 제한이 없고, 비밀번호 찾기는 이름·휴대폰만으로 본인을 확인함. 실제 사용자를 받기 전에 문자·이메일 인증과 시도 제한을 넣어야 함

## SOS·알림 API (프론트엔드용)
| 요청 | 하는 일 |
|---|---|
| `POST /api/events/sos/` | 사용자가 SOS 보내기 → `201 {"event_id", "guardian_count"}`. 이벤트를 저장하고 승인된 보호자 모두에게 `sos` 알림 (보호자가 없어도 기록은 남김) |
| `POST /api/events/<event_id>/cancel/` | 보낸 SOS 취소 → `{"guardian_count"}`. 취소 시각 저장 + `sos_canceled` 알림. 이미 취소했으면 `400` |
| `GET /api/events/<event_id>/` | 내가 보낸 신고 진행 상황 → `{"guardians": [{name, confirmed_at}], "reported_119"}`. 본인 기록만 (`404`) |
| `GET /api/alerts/` | 내 알림 최근 100건(최신순) `{"alerts": [{alert_id, alert_type, message, sent_at, confirmed_at, event_id, reading_id}], "unread_count"}` |
| `POST /api/alerts/<alert_id>/confirm/` | 알림 확인 (확인 시각 저장) |

- 내 정보(`me/`)에 `unread_alerts`(안 읽은 알림 수)가 붙음
- 혈당 알림 (직접 입력·측정기 기록 저장 때, 최근 1시간 안에 잰 기록만):
  - 매우 낮음·범위 밖 낮음, 매우 높음·범위 밖 높음 단계에 처음 들어가면 `emergency`(위급)
  - 같은 단계가 이어지면 보내지 않음. 낮음·목표·높음으로 돌아오면 "돌아왔다" 안내(`glucose`, 기록 단계가 위험 단계가 아니라서 구분, 다시 알리지 않음)
- 연결 요청: 보호자가 요청하면 사용자에게 `link_request`. 승인 기다리는 요청이 모두 처리되면 확인한 것으로 둠
- 낙상·오래 안 움직임은 저장 함수(`apps/events/services.record_event`)만 있음. 로봇 연결 단계에서 알림 규칙을 정함
- 119 문자 (`apps/events/emergency.py`, 솔라피): SOS와 낙상·오래 안 움직임 중 결과가 도움 필요·응답 없음이면 사건당 한 번. 보낸 신고가 취소되면 취소 문자 한 통
  - 시연 중에는 실제 119가 아니라 `SMS_EMERGENCY_TO`(사람 휴대폰)로 보냄. 01X 휴대폰 번호가 아니면 보내지 않음
  - 내용: 이름·만 나이·성별, 사건 종류·시각, 주소(회원 `address`·`address_detail`), 주보호자 이름·관계·연락처
  - 키·번호 설정이 없으면(로컬·테스트) 보내지 않고 `skipped`로 기록. 결과는 관리자 화면 "119 문자 기록"
- 미측정 알림은 로봇 단계로 미룸 (사용자가 집에 있는 게 확인됐는데 측정기 기록이 5분 동안 없으면 알림)
- 휴대폰 알림창 푸시와 확인할 때까지 다시 알림(위급·SOS만 1분 간격, 나머지는 한 번만)은 6-2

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
      "glucose_level": "target",
      "reading_source": "cgm"
    }
  ],
  "has_more": false
}
```

- `measured_at`은 UTC. 화면에서 한국 시각으로 바꿔 표시
- `glucose_level`: `very_low`(<54) `low`(54~69) `target`(70~180) `high`(181~250) `very_high`(>250), 측정 범위(40~500) 밖이면 `out_low`·`out_high`이고 `value_mg_dl`은 `null`
- `reading_source`: `cgm`(측정기) · `manual`(직접 입력)
- `has_more`가 `true`면 조건에 맞는 기록이 더 있음. `limit`을 늘리거나 기간을 나눠 요청
- 오류: 로그인 안 함 `401`, 쿼리 값 오류 `400` (`{"detail": "..."}`)

`POST /api/glucose/readings/`: 사용자가 혈당을 직접 입력 (`reading_source` `manual`). 본문 `{"value_mg_dl": 120, "measured_at": "2026-12-23T08:30:00+09:00"}`
- `value_mg_dl`: 40~500 정수 (케어센스 에어 측정 범위와 같게)
- `measured_at`: 지난 24시간 안, 시간대 포함. 빼면 지금 시각
- `glucose_level`은 서버가 계산. 성공 `201` + 저장된 기록, 같은 시각 직접 입력이 있으면 `400`, 보호자는 `403`

측정기 기록은 `integrations/cgm/records.py`의 공통 형식(`CgmRecord`)으로 바꿔 저장함. 시연은 덱스콤 샌드박스 변환기(`dexcom_sandbox/convert.py`), 케어센스 에어는 형식 확인 후 추가 (`caresens_air/README.md`)

덱스콤 주소는 샌드박스로 고정되어 실제 환자 데이터에는 연결되지 않음.
