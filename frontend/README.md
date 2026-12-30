# frontend
덕이(DEOKi) 앱. React(JavaScript) + Vite + Tailwind CSS 반응형 웹앱(PWA).
로그인 역할별 화면: 사용자(당사자) / 보호자·요양보호사.

## 실행 (개발)
사전 준비: Node.js 24, Django 서버 실행 중(backend/README.md)

```powershell
cd frontend
npm install
npm run dev
```
`http://localhost:5173` 접속. `/api` 요청은 Vite가 Django(`127.0.0.1:8000`)로 넘김.

### 배포 서버 데이터로 개발하기
```powershell
cd frontend
npm run dev:server
```
`/api` 요청을 배포 서버(`https://deoki.kr`)로 넘겨요. 덱스콤 키나 로컬 Django 없이 실제 샌드박스 혈당으로 그래프를 만들 수 있어요.
- 계정: 앱에서 회원가입하거나 관리자에게 시험 계정을 받아요. 혈당은 로그인한 본인 것만 보여서, 그 계정에 덱스콤 샌드박스를 연결해야 해요 (infra/README.md)
- 회원가입 · 보호자 연결 · 혈당측정기 화면도 실제 서버로 동작해요. 혈당측정기는 관리자가 관리자 화면에서 등록해 줘야 보여요
- 배포 서버의 실제 DB를 쓰므로 함부로 지우거나 바꾸지 않아요

검사·빌드: `npm run lint`, `npm run build` (결과물은 `dist/`). PWA 설치와 자동 업데이트는 빌드한 앱에서만 동작하며 `npm run preview`(`http://localhost:4173`)로 확인.

### 서버 없이 화면만 확인하기 (확인용 앱)
```powershell
cd frontend
npm run build:preview
npx vite preview --outDir dist/preview
```
예시 데이터로 모든 화면을 볼 수 있어요. 오른쪽 `확인` 단추로 사용자 · 보호자와 상황(넘어짐, 저혈당, SOS, 측정기 없음)을 바꿔요.
- 예시 데이터는 `src/api/preview.js`, 단추와 목록은 `src/PreviewApp.jsx`에만 있어요. `npm run build`에는 들어가지 않아요
- 값은 모두 지어낸 것이라 실제 서버가 되는지는 `npm run dev`로 따로 확인해요

### 시연용 신고 번호
보호자 화면의 `119 신고`는 진짜 119가 아니라 정해 둔 팀원 번호로 전화해요. 번호는 개인정보라 저장소에 올리지 않고 `frontend/.env.local` 파일을 만들어 적어요 (깃에 안 올라가요).
```
VITE_EMERGENCY_TEL=팀원번호
```
- 적은 뒤에는 `npm run dev`나 빌드를 다시 해야 바뀌어요. 번호가 없으면 전화하지 않고 "시연용 신고 번호가 아직 없어요"가 나와요
- 배포 서버는 `infra/compose.yaml`의 `web` 빌드에 `args: VITE_EMERGENCY_TEL`을 넣어야 해요 (아직 안 넣었어요). 번호는 앱 파일에 들어가서 앱을 연 사람은 찾아볼 수 있어요

## 지금 있는 것

| 위치 | 역할 |
|---|---|
| `src/App.jsx` | 주소와 화면 연결, 역할 확인 |
| `src/api/` | 서버 요청 (CSRF 처리 포함). 파일 위 `[서버 준비 필요]`는 서버에 아직 없는 요청 |
| `src/hooks/` | 로그인(`useAuth`), 받아 오기(`useLoad`), 돌보는 분(`useCare` · `useSubject`), 새 알림(`useAlertWatch`), 글씨 크기 · 밝기(`useDisplay`) |
| `src/components/ui/` | 상단바, 하단 탭, 버튼, 시트, 확인창, 설정 줄 같은 공통 부품 |
| `src/components/charts/` | 하루 혈당 그래프, 시간대별 막대그래프 |
| `src/pages/` | 화면. `auth/` 로그인 전, `senior/` 사용자, `caregiver/` 보호자, 바로 아래는 둘이 같이 쓰는 화면 |
| `src/autoUpdate.js` | 새 버전이 올라오면 앱을 자동으로 바꿈 |
| `public/manifest.webmanifest`, `public/icons/` | 설치할 때 쓰는 앱 이름과 아이콘, 덕이 그림 |
| `public/sw.js` | 인터넷이 끊겼을 때 안내 화면 표시 |

## 바꿀 때 지킬 것
- **반응형:** 기본은 폰, `md:`(768px 이상)는 태블릿, `lg:`(1024px 이상)는 데스크톱
- **자동 업데이트:** 앱으로 돌아올 때와 30분마다 확인. 글자를 입력하는 중에는 미룸. 배포 서버는 `index.html`과 `sw.js`를 `Cache-Control: no-cache`로 내보내야 함
- **개인정보:** 혈당 등 API 응답을 서비스워커 캐시나 `localStorage`에 저장하지 않음

## 화면 흐름 (Figma 01_1 사용자 · 02_1 보호자)
- 처음 실행 → 소개 4장(한 번만) → 홈 화면에 추가 · 알림 허용 안내 → 시작 화면 → 로그인 · 회원가입
- 사용자 가입: 역할 고르기 → 내 정보(이름 · 아이디 · 비밀번호 · 휴대폰 · 이메일)와 동의 → 환영 → 보호자 연결 코드 → 건강 정보(성별 · 나이는 여기에서만 골라요. 서버가 준비됐을 때만)
- 보호자 가입: 역할 고르기 → 내 정보 → 환영 → 돌보는 분 연결(코드 6자리 → 관계 고르기) → 3분 안에 입력하면 승인 없이 바로 연결
- 사용자(`/home`, `/report/…`, `/my/…`, `/settings/…`, `/sos`): 하단 탭 가운데 `응급 신고`를 3초 누르면 보호자에게 알림
- 보호자(`/g/home`, `/g/report/…`, `/g/care/…`, `/g/settings/…`, `/g/emergency/…`): Figma `02` 페이지 A′ 디자인이에요. 돌봄 탭은 목록(`/g/care`) → 한 분(`/g/care/번호`) 순서이고, 보고서는 왼쪽 위 동그라미로 볼 사람을 바꿔요. 일반 보호자는 읽기만, 주보호자는 일정 · 설정까지. 역할 바꾸기는 설정 → 보호자 권한 설정(`/g/settings/roles`)
- 하단 탭은 탭 첫 화면과 보고서에만 보여요. 메뉴 목록은 `src/components/ui/menus.js`
- 서버에 아직 없는 기능은 값을 지어내지 않고 "준비 중이에요"로 보여요 (JSON이 아닌 404면 자동으로)

## 디자인 토큰 (`src/index.css`)
언제 어떤 색·글자·문구를 쓰는지는 [DESIGN.md](DESIGN.md)를 따름.

Figma 새 색("따뜻한 노랑") 변수 값을 따름.

| 쓰는 곳 | Tailwind |
|---|---|
| 막대 · 점 · 켠 스위치 | `bg-brand` (글씨에는 흐려서 쓰지 않아요) |
| 버튼 글씨 · 고른 글씨 | `text-brand-dark` |
| 확인 버튼 · 고른 칩 / 옅은 바탕 / 테두리 | `bg-brand-soft`, `bg-brand-subtle`, `border-brand-border` |
| 그래프 선과 막대 | `data` |
| 글씨 · 회색 글씨 / 바탕 | `text-ink`, `text-muted` / `bg-page`, `bg-fill`, `bg-subtle` |
| 응급 · 정상 · 주의 | `sos…`, `ok…`, `warn…` |
| 간격 4~32px | `p-lg`, `gap-md`, `px-2xl` … |
| 글자 | `text-display`, `text-large`, `text-title1`, `text-title2`, `text-body`, `text-sub`, `text-caption`, `text-tab` |
| 역할이 정해진 글자 (굵기 포함) | `text-value-lg`, `text-value`, `text-status-lg`, `text-status`, `text-message` |

- 간격 이름(`md`, `lg` …)을 토큰으로 정의해서 `max-w-md` 같은 크기 이름은 12px 등으로 바뀌어요. 폭은 `max-w-[448px]`처럼 숫자로 써요.
- 글자 크기는 rem이라 설정의 글씨 크기를 따라 커져요. 그래프 축 글자만 px로 고정해요.
- 같은 속성 두 개를 겹쳐 쓸 때는 뒤에 `!`를 붙여요 (예: `px-0!`). 클래스 순서로는 이기지 못해요.
- 아이콘은 Figma와 같은 Lucide(`lucide-react`). 이모지는 쓰지 않고 덕이 그림(`components/ui/Art.jsx`)을 써요.

## 서버 API
아래 API는 모두 서버(Django)에 있어요 (2026-12-22). 화면은 로컬 Django(`npm run dev`)나 배포 서버(`npm run dev:server`)로 확인해요. 자세한 규칙은 backend/README.md, 표·칸 이름은 docs/TABLE_SPEC.md.

| 화면 | 요청 | 돌려받는 값 |
|---|---|---|
| 내 정보에 추가 | `GET /api/auth/me/` | `member_id`(U0001 · G0001), `name`, 사용자면 `guardian_count`, 보호자면 `linked_senior: { name } \| null`, `waiting_count` |
| 회원가입 | `POST /api/auth/signup/` 공통 `{ role, username, password, name, gender, phone, agreed }` + 사용자 `{ birth_date, health_agreed }` / 보호자 `{ birth_year }` | 내 정보 (가입하면서 로그인) |
| 아이디 중복 확인 | `GET /api/auth/username-check/?username=` | `{ available }` |
| 아이디 찾기 | `POST /api/auth/find-username/` `{ name, phone }` | `{ name, masked_username, joined_at, role }` |
| 비밀번호 찾기 2단계 | `POST /api/auth/password-reset/verify/` `{ username, name, phone }` | `{ token }` |
| 비밀번호 찾기 3단계 | `POST /api/auth/password-reset/` `{ token, password }` | - |
| 보호자 연결 코드 · 재발급 | `GET` · `POST /api/links/code/` | `{ code }` (만료 없음. POST는 새 코드. 화면은 6자리인데 서버는 아직 10자리예요) |
| 보호자 연결 목록 | `GET /api/links/` | 사용자 `{ guardians }` / 보호자 `{ seniors }`. 한 줄 `{ link_id, name, relation, level, approved, linked_at }` |
| 보호자가 연결 요청 | `POST /api/links/` `{ code, relation }` | `{ link }` (틀림 · 이미 요청 · 인원 초과면 `detail` 문구와 400) |
| 사용자가 승인 · 주보호자 바꾸기 | `POST /api/links/{link_id}/approve/` · `/primary/` | `{ link }` |
| 거절 · 요청 취소 · 연결 해제 | `DELETE /api/links/{link_id}/` | `{ detail }` |
| 보고서 · 혈당측정기 | `GET /api/cgm/sensor/` | `{ sensor_name, serial_no, connected_on: "YYYY-MM-DD", wear_days, connected, last_received_at }`, 측정기가 없으면 `null` |
| 혈당측정기 연결 · 새 측정기로 바꾸기 | `POST /api/cgm/sensor/` | 측정기 정보. 연동이 없으면 409 → `/api/cgm/dexcom/connect/`로 이동 |
| 혈당측정기 사용 기간 바꾸기 | `PATCH /api/cgm/sensor/` `{ wear_days }` (1~15) | 바뀐 측정기 정보 |
| 혈당 기록 | `GET /api/glucose/readings/` | `{ readings: [{ measured_at, value_mg_dl, glucose_level, reading_source }], has_more }` |
| 혈당 직접 입력 | `POST /api/glucose/readings/` `{ value_mg_dl, measured_at }` (40~500, 지난 24시간) | 저장된 기록 (201) |
| SOS 보내기 · 취소 | `POST /api/events/sos/` · `POST /api/events/{event_id}/cancel/` | `{ event_id, guardian_count }` · `{ guardian_count }` |
| 🔔 알림 목록 · 확인 | `GET /api/alerts/` · `POST /api/alerts/{alert_id}/confirm/` | `{ alerts, unread_count }` · `{ alert }`. 안 읽은 개수는 내 정보 `unread_alerts` |

남은 일: 자동 로그인 끄기(브라우저 닫으면 로그아웃), 휴대폰 알림창 푸시(6-2)

### 서버 준비 필요 (화면이 먼저 만들어 둔 요청)
서버에 없으면 화면에는 "준비 중이에요"가 나와요. 모양은 제안이라 백엔드와 정해서 바꿔도 돼요 (`src/api/` 파일 위 설명 참고).

| 화면 | 요청 |
|---|---|
| **회원가입 (지금은 실패해요)** | 화면에서 생년월일 · 출생연도 · 성별을 뺐어요. `POST /api/auth/signup/`에서 `birth_date` · `birth_year` · `gender` 필수를 풀고, 아이디 형식과 비밀번호 8자 규칙을 화면(형식 없음, 4글자 이상)과 맞추고, `email`(선택)을 저장해야 해요 |
| **보호자 연결 (지금은 실패해요)** | 화면을 6자리 · 3분 제한 · 승인 없이 바로 연결로 바꿨어요. ① `GET · POST /api/links/code/`가 `{ code, expires_in }`(남은 초, 처음 180)을 주고, 시간이 지난 코드로 `GET`하면 새 코드를 줘요 ② `POST /api/links/`는 `senior_name` 없이 `{ code, relation }`만 받고, 시간 안의 코드면 바로 연결하고 `approved: true`를 줘요. 첫 보호자가 주보호자예요 ③ 지난 코드 · 틀린 코드는 400과 `detail` 문구 ④ 6자리는 맞혀 볼 수 있으니 틀린 횟수를 꼭 제한하고, 연결되면 사용자에게 알림을 보내요 ⑤ 서버 `apps/accounts/services.py`의 `LINK_CODE_LENGTH`를 10에서 6으로 바꾸고, 이미 가입한 사용자는 코드를 재발급받아야 해요 |
| 개인정보 수정 · 비밀번호 변경 · 탈퇴 | `GET · PATCH /api/auth/profile/`, `POST /api/auth/password-change/`, `POST /api/auth/withdraw/` |
| 건강 정보 | `GET · PUT /api/health/` |
| 오늘 할 일 · 일정 | `GET · POST /api/schedules/?from=&to=`, `PATCH · DELETE /api/schedules/{id}/`, `POST /api/schedules/{id}/done/` |
| 알림 · 소리 설정 | `GET · PATCH /api/settings/alerts/` |
| 직접 입력한 혈당 고치기 · 지우기, 측정 시점 | `PATCH · DELETE /api/glucose/readings/{id}/`, 기록에 `reading_id` · `moment` |
| 측정기 붙인 날 바꾸기 | `PATCH /api/cgm/sensor/` `{ connected_on }` |
| 덕이 로봇 등록 · 상태 · 소리 | `GET · POST · PATCH /api/robot/`, `POST /api/robot/reconnect/` |
| 응급 신고 진행 · 119 신고 기록 | `GET /api/events/{id}/` `{ guardians, reported_119 }`, `POST /api/events/{id}/call-119/` |
| 사용자에게 뜨는 넘어짐 · 저혈당 창 | 알림 종류 `fall_check`, `glucose_low` |
| 보호자가 보는 돌보는 분 | `GET /api/care/` `{ seniors }`, `/api/care/{link_id}/` 아래 `glucose/readings/` · `schedules/` · `health/` · `cgm/sensor/` · `robot/` · `alert-settings/` · `guardians/` · `hand-over/`. 승인된 연결인지, 주보호자인지 서버가 확인해야 해요 |
| 위급 알림 상세 | 알림에 `senior { link_id, name, relation, phone }`, `place`, `state`, `glucose`, `logs [{ kind, text, at }]`. 위급 알림에 `POST /api/alerts/{id}/confirm/`이 오면 그 일은 "처리 완료"예요. 다른 보호자에게도 `logs`에 `{ kind: "done", text }`로 보여줘야 해요 |
| 알림이 온 곳 (선택) | 알림에 `source`(예: "덕이 카메라", "연속혈당측정기"). 없으면 화면에 "혈당 · 복약 · 위급"처럼 종류만 보여줘요. 혈당 알림은 `glucose` 값이 있어야 위험 · 주의를 정확히 나눠요 |
