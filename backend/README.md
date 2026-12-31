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

## 앱 API 공통 약속 (프론트엔드용)
- 오류는 `{"detail": "화면에 보여 줄 문구"}` + 400·401·403·404·409·429. 성공은 항상 JSON (지우기도 `{"detail"}`)
- 없는 데이터는 `200` + `null` (측정기·로봇·건강 정보 없음). 시각은 시간대 있는 ISO, 날짜 `YYYY-MM-DD`, 일정 시간 `HH:MM`, "오늘"은 한국 시간
- 보호자용 `/api/care/<link_id>/...`는 사용자 본인용과 값 모양이 같음. 승인된 내 연결이 아니면 `404`, 일반 보호자가 바꾸려 하면 `403`

## 회원가입·보호자 연결
| 요청 | 하는 일 |
|---|---|
| `POST /api/auth/signup/` | 가입하고 바로 로그인. 공통 `role`, `username`(20자 이하, 형식 자유), `password`(4글자 이상), `name`, `phone`, `agreed`, `email`(선택). 사용자만 `birth_date`, `health_agreed`. 성별은 건강 정보에서 받음 |
| `GET /api/auth/me/` | 사용자에게 `health_done`·`address_done`(가입 뒤 건강 설문·주소 이어 하기) |
| `GET` · `POST /api/links/code/` | 사용자의 연결 코드 `{"code": "123456", "expires_in": 180}`. 6자리·3분. `GET`은 없거나 지났으면 새로, `POST`는 재발급 |
| `POST /api/links/` | 보호자가 `{"code", "relation"(선택)}`으로 바로 연결 → `201 {"link": {…, "approved": true}}`. 첫 보호자가 주보호자. 코드는 한 번만. 틀린 코드 `400`, 보호자·접속 주소마다 5분에 5번 넘으면 `429` |
| `PATCH /api/links/<link_id>/` | 그 연결의 보호자가 관계 저장 `{"relation"}` (비워도 됨) |
| `GET /api/links/`, `POST …/primary/`, `DELETE /api/links/<link_id>/` | 목록·주보호자 바꾸기(사용자)·연결 끊기. 주보호자가 빠지면 먼저 연결된 보호자가 주보호자. 예전 승인 대기 요청용 `POST …/approve/`도 남아 있음 |

- 연결 인원: 사용자당 보호자 3명(주1·일반2), 보호자당 사용자 5명

## 내 정보
| 요청 | 하는 일 |
|---|---|
| `GET` · `PATCH /api/auth/profile/` | `{username, name, phone("010-0000-0000"), email, birth_date, address: {postcode, road, detail} | null}`. 보호자는 `birth_date`·`address` 없음. 바뀐 칸만. 아이디는 못 바꿈 |
| `GET` · `PUT /api/health-info/` | 사용자 건강 정보 `{gender, age, height_cm, weight_kg, diabetes_type, very_low, target_low, target_high, very_high}` 또는 `null`. `age`는 생년월일로 계산(읽기만). 목표 범위를 바꿔도 위급 알림 기준(54·250)은 그대로. `/api/health/`는 서버 상태 확인용 |
| `POST /api/auth/password-change/` | `{current_password, password}`. 로그인은 유지. 틀린 횟수 5분 5번 |
| `POST /api/auth/withdraw/` | `{password}`. 사용자는 기록·연결 모두 삭제(로봇은 연결만 풂), 보호자는 내 계정만 삭제하고 주보호자 넘김 |
| `GET` · `PATCH /api/settings/alerts/` | 내 기기 알림 `{all_off, night_off(22~7시)}`. 켜도 위급·응급 119는 울림 |
| `GET /api/push/key/`, `POST` · `DELETE /api/push/subscriptions/` | 웹 푸시 공개키, 이 기기 구독 저장(`PushSubscription.toJSON()` 그대로)·끊기(`{endpoint}`) |

## 일정·혈당·측정기
| 요청 | 하는 일 |
|---|---|
| `GET /api/schedules/?from=&to=` | 기간(둘 다 포함, 100일까지) 일정. 반복 일정은 날짜마다 한 줄(`schedule_id` 같고 `date` 다름) `{schedule_id, kind, title, memo, date, time, done, repeat, weekdays}` |
| `POST /api/schedules/`, `PATCH` · `DELETE /api/schedules/<id>/` | 추가·수정·삭제. `kind`에 `other`(기타). 반복이면 전체에 적용, 지운 반복 일정은 어제로 끝내 지난 완료 기록 유지 |
| `POST /api/schedules/<id>/done/` | `{date, done}` 그 날만 했음·되돌리기 (오늘 이후 날짜는 안 됨) |
| `PATCH` · `DELETE /api/glucose/readings/<reading_id>/` | 직접 입력한 기록만 고치기·지우기 (측정기 기록 `403`). 기록에 `reading_id`·`moment`(측정 시점 20자) |
| `GET` · `POST` · `PATCH /api/cgm/sensor/` | 혈당측정기. `PATCH`는 `wear_days`(1~15)·`connected_on`(미래 안 됨) |

## 보호자가 돌보는 분 보기 (`/api/care/`)
| 요청 | 주보호자 | 일반 보호자 |
|---|---|---|
| `GET /api/care/` (홈 카드: 오늘 혈당·이번 주(일~토) 일정·로봇·측정기 연결, 만 나이) | 읽기 | 읽기 |
| `GET` · `PATCH …/profile/` (이름·생년월일·휴대폰·주소. 이메일은 본인만 바꿈) | 읽기·수정 | `403` |
| `GET` · `PUT …/health/`, `GET` · `PATCH …/cgm/sensor/`, `GET` · `PATCH …/robot/` | 읽기·수정 | 읽기 |
| `GET …/glucose/readings/`, `GET …/journal/?before=&limit=` | 읽기 | 읽기 |
| `GET` · `POST …/schedules/`, `PATCH` · `DELETE …/schedules/<id>/` | 읽기·수정 | 읽기 |
| `GET` · `PATCH …/alert-settings/` `{mine: {glucose, hospital, missed}, senior: {schedule, measure}}` | 읽기·수정 | 읽기 |
| `GET …/guardians/` `{guardians: [{link_id, name, relation, level, is_me}]}` | 읽기 | 읽기 |
| `POST …/hand-over/` `{guardian_link_id}` (나는 일반 보호자가 됨) | 가능 | `403` |

- 생년월일·이메일·주소는 `profile` 말고는 어느 응답에도 넣지 않음. 권한은 요청마다 DB에서 확인

## 로봇
| 요청 | 하는 일 |
|---|---|
| `GET /api/robot/` | `{connected, battery, volume}` 또는 `null`. 연결·배터리는 게이트웨이가 알려 줘야 바뀜 |
| `POST /api/robot/` | `{code}` 기기 코드 6자리로 등록 (틀린 횟수 5분 5번) |
| `PATCH /api/robot/`, `POST /api/robot/reconnect/` | 소리 `{volume: 0~100}`·다시 연결 → `202` + `command{command_id, status: "queued"}`. 명령 이력만 남김 (게이트웨이 전송은 아직 없음) |

## 응급·알림
| 요청 | 하는 일 |
|---|---|
| `POST /api/events/sos/` | 사용자가 응급 119 → `201 {"event_id", "guardian_count"}`. 보호자 모두에게 `sos`, 119 문자 |
| `GET /api/events/<event_id>/` | 신고 진행 상황 `{guardians: [{name, level, confirmed_at}], reported_119, report: {status, at, address} | null, canceled: {by, name, at, is_me} | null}`. 본인·승인된 보호자. `address`는 주보호자만. 취소·처리 완료 뒤에도 봄 |
| `POST /api/events/<event_id>/cancel/` | 취소. 사용자는 자기가 누른 응급 119만, 보호자(주·일반)는 덕이 자동 신고까지. 처리 완료·이미 취소면 `409`. 취소한 사람 빼고 모두에게 `sos_canceled` |
| `POST /api/events/<event_id>/call-119/` | 보호자가 119 신고를 누른 기록만 |
| `GET /api/alerts/` | 최근 100건. 한 줄에 `senior{link_id, name, relation, phone}`·`place`·`state`·`glucose`·`source`·`logs[{kind, text, at, by}]`·`report{status, at}` |
| `POST /api/alerts/<alert_id>/confirm/` | 확인. 보호자가 위급·응급 119를 확인하면 처리 완료(다른 보호자 `logs`에 `done`, 다시 보내기 멈춤) |

- 알림 종류: `emergency` `sos` `sos_canceled` `auto_report` `glucose` `glucose_low` `no_record` `link_request` `schedule` `done` `device`
- 덕이가 응급으로 판단(`apps/events/services.report_robot_emergency`): 묻지 않고 보호자 `emergency`·사용자 `auto_report` → 119 문자. 게이트웨이가 부를 함수 (아직 부르는 곳 없음)
- 119 문자(`apps/events/emergency.py`, 솔라피): 시연은 `SMS_EMERGENCY_TO`(사람 휴대폰)로만. 01X가 아니면 안 보냄. 설정이 없으면 `skipped`(화면에는 `failed`)
- 혈당: 위험 단계에 처음 들어가면 보호자 `emergency`, 매우 낮음이면 사용자에게도 `glucose_low`(저혈당 창). 돌아오면 `glucose`
- 웹 푸시(`apps/alerts/push.py`): VAPID 키가 있을 때만. 위급·응급 119는 확인·취소·처리 완료 전까지 1분마다(최대 1시간) `worker`가 다시 보냄
- 센서 교체 알림(`device`): 바꿀 날 2일 전 9시 사용자·보호자, 당일 20시까지 교체 기록 없으면 보호자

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
