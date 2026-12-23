# frontend
덕이(DEOKi) 앱. React(JavaScript) + Vite + Tailwind CSS 반응형 웹앱(PWA).
로그인 역할별 화면: 당사자 / 보호자·요양보호사 (알림 내역, 로봇 상태 확인·원격 제어, 혈당 추이).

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

## 지금 있는 것
앱이 동작하는지 확인하는 기본 뼈대. 화면 구성과 디자인은 자유롭게 바꿔도 됨.

| 위치 | 역할 |
|---|---|
| `src/App.jsx` | 로그인 상태와 역할에 따라 보여줄 화면 선택 |
| `src/api/` | 서버 요청 (CSRF 처리 포함) |
| `src/hooks/` | 로그인 상태, 혈당 불러오기 |
| `src/pages/` | 로그인, 당사자(혈당), 보호자(준비 중) 화면 |
| `src/autoUpdate.js` | 새 버전이 올라오면 앱을 자동으로 바꿈 |
| `public/manifest.webmanifest`, `public/icons/` | 설치할 때 쓰는 앱 이름과 아이콘 |
| `public/sw.js` | 인터넷이 끊겼을 때 안내 화면 표시 |

## 바꿀 때 지킬 것
- **반응형:** 기본은 폰, `md:`(768px 이상)는 태블릿, `lg:`(1024px 이상)는 데스크톱
- **자동 업데이트:** 앱으로 돌아올 때와 30분마다 확인. 글자를 입력하는 중에는 미룸. 배포 서버는 `index.html`과 `sw.js`를 `Cache-Control: no-cache`로 내보내야 함
- **개인정보:** 혈당 등 API 응답을 서비스워커 캐시나 `localStorage`에 저장하지 않음

## 화면 흐름 (Figma 01_사용자 계정 · 화면흐름도 1_로그인가입_흐름)
- 처음 실행 → DEOKi 소개 4장(한 번만) → 시작 화면 → 로그인(사용자/보호자 탭) · 회원가입
- 사용자 가입: 역할 고르기 → 내 정보(성별 · 생년월일 고르기 시트 · 개인정보·건강정보 동의) → 가입 완료(보호자 연결 코드 10자리 + 복사 · 재발급 아이콘)
- **백엔드 임시 화면:** 12-22 백엔드가 만들거나 고친 화면은 파일 맨 위에 `[백엔드 임시 화면]` 주석이 있어요. 기능 확인용이라 디자인 확인 · 수정이 필요해요 (`grep -rn "백엔드 임시 화면" src`)
- 보호자 가입: 역할 고르기 → 보호자 정보(성별 · 출생연도(나이로 표시) · 개인정보 동의) → 사용자 연결 요청(사용자 이름 + 코드 10자리 + 관계) → 사용자가 승인하면 연결
- 보호자 연결관리: 사용자는 `/settings/guardians`(코드 복사 · 재발급 · 승인 · 거절 · 주보호자 바꾸기 · 연결 해제), 보호자는 `/g/settings/link`(요청 취소 · 연결 해제 · 더 연결하기). 사용자당 보호자 3명 · 보호자당 사용자 5명
- 아이디 찾기 / 비밀번호 찾기(아이디 확인 → 본인 확인 → 새 비밀번호)
- 로그인 후: 상단 ☰ 전체 메뉴 · 🔔, 하단 탭(사용자 5칸: 홈 · 보고서 · SOS · 마이 · 설정 / 보호자 4칸)
- 메뉴 목록은 `src/components/ui/menus.js` (메뉴구조도 v14 기준). 아직 없는 화면은 `PlaceholderPage`가 자리만 잡아 둠

## 디자인 토큰 (`src/index.css`)
Figma `00_디자인 시스템` 변수 값을 따름. 원래 이름(canvas · ink · muted · line · brand)은 유지.

| Figma | Tailwind |
|---|---|
| color/brand/primary · brand/soft · brand/subtle | `brand`, `brand-soft`, `brand-subtle` |
| text/primary · text/secondary | `text-ink`, `text-muted` |
| bg/page · bg/muted · bg/subtle | `bg-page`, `bg-fill`, `bg-subtle` |
| spacing xs·sm·md·lg·xl·2xl·3xl (4~32px) | `p-lg`, `gap-md`, `px-2xl` … |
| radius 8 · 12 · 16 | `rounded-lg`, `rounded-xl`, `rounded-2xl` (Tailwind 기본값 그대로) |
| 기본/제목 1 · 제목 2 · 본문 · 캡션 · 탭 라벨 · 숫자 큰 | `text-title1`, `text-title2`, `text-body`, `text-caption`, `text-tab`, `text-number` |

- 간격 이름(`md`, `lg` …)을 토큰으로 정의해서 `max-w-md` 같은 크기 이름은 12px 등으로 바뀌어요. 폭은 `max-w-[448px]`처럼 숫자로 써요.
- 아이콘은 Figma와 같은 Lucide(`lucide-react`)

## 서버 API
아래 API는 모두 서버(Django)에 있어요 (2026-12-22). 가짜 서버(mock)는 12-23에 지웠어요. 화면은 로컬 Django(`npm run dev`)나 배포 서버(`npm run dev:server`)로 확인해요. 자세한 규칙은 backend/README.md, 표·칸 이름은 docs/TABLE_SPEC.md.

| 화면 | 요청 | 돌려받는 값 |
|---|---|---|
| 내 정보에 추가 | `GET /api/auth/me/` | `member_id`(U0001 · G0001), `name`, 사용자면 `guardian_count`, 보호자면 `linked_senior: { name } \| null`, `waiting_count` |
| 회원가입 | `POST /api/auth/signup/` 공통 `{ role, username, password, name, gender, phone, agreed }` + 사용자 `{ birth_date, health_agreed }` / 보호자 `{ birth_year }` | 내 정보 (가입하면서 로그인) |
| 아이디 중복 확인 | `GET /api/auth/username-check/?username=` | `{ available }` |
| 아이디 찾기 | `POST /api/auth/find-username/` `{ name, phone }` | `{ name, masked_username, joined_at, role }` |
| 비밀번호 찾기 2단계 | `POST /api/auth/password-reset/verify/` `{ username, name, phone }` | `{ token }` |
| 비밀번호 찾기 3단계 | `POST /api/auth/password-reset/` `{ token, password }` | - |
| 보호자 연결 코드 · 재발급 | `GET` · `POST /api/links/code/` | `{ code }` (10자리, 만료 없음. POST는 새 코드) |
| 보호자 연결 목록 | `GET /api/links/` | 사용자 `{ guardians }` / 보호자 `{ seniors }`. 한 줄 `{ link_id, name, relation, level, approved, linked_at }` |
| 보호자가 연결 요청 | `POST /api/links/` `{ senior_name, code, relation }` | `{ link }` (틀림 · 이미 요청 · 인원 초과면 `detail` 문구와 400) |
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
