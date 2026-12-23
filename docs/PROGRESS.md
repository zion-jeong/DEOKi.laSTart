# PROGRESS

## 목차
1. 진행 기록
2. 다음 할 일

## 진행 기록

### 2026-12-14 폴더 뼈대 생성 완료
- 확정 기술스택 기준 폴더 트리 생성 (빈 폴더 .gitkeep, 최상위 README.md)
- 루트 AGENTS.md, docs/ARCHITECTURE.md 작성
- docs 문서 틀 생성 (PRD, PROGRESS, HARDWARE, PROTOCOL, SAFETY)
- 제외 폴더 목록 (나중에 추가 예정)
  - tests/e2e/
  - infra/ 전체 (MVP 이후 추가, docker·postgres·env 포함)
  - infra/github-actions/
  - infra/ota/, infra/provisioning/ (초기엔 USB 업로드·수동 등록)
  - tests/hil/ (docs/SAFETY.md 체크리스트로 수동 점검 대체)
  - .agents/agents/hardware-safety.md (초기엔 reviewer.md가 겸임)
  - physical/devices/voice-kiosk/, physical/simulator/wokwi/: 우리 프로젝트 해당 없음

### 2026-12-16 Django 서버 뼈대·덱스콤 샌드박스 연동 코드
- Django + PostgreSQL 설정, 역할이 있는 회원 모델
- 덱스콤 OAuth 연결, 혈당 수신·저장 (`sync_cgm`, 12-23 이름 변경. 배포 서버 5분마다 자동 실행)
- 덱스콤 샌드박스 앱 키로 연결·혈당 저장 확인
- 혈당 조회 API `GET /api/glucose/readings/` (로그인한 본인 기록만, 사용법은 backend/README.md)
- 앱용 로그인 API `/api/auth/` (me, login, logout. 세션 쿠키 방식, 사용법은 backend/README.md)
- 프론트엔드 PWA 뼈대: 로그인, 혈당 확인, 반응형, 설치, 자동 업데이트 (사용법은 frontend/README.md)

### 2026-12-17 인터넷 서버 배포 준비
- 배포 위치 결정: AWS Lightsail 서울 서버 한 대에 앱·Django·PostgreSQL을 함께 올림 (데이터를 한국에 두고, 잠들지 않고, 나중에 로봇 연결도 같은 서버에서 처리하려고)
- `infra/` 배포 구성 추가 (사용법은 infra/README.md)
- 로그인 시도 제한을 관리자 화면에도 적용
- 미완료: 실제 서버에서 이미지 빌드·HTTPS·백업 복원 확인, 회원가입 API, 보호자-당사자 연결, 자동 동기화
- 덱스콤 토큰을 암호화해 DB에 저장 (키는 `.env`의 `TOKEN_ENCRYPTION_KEYS`, 사용법은 backend/README.md)

### 2026-12-21 이름 변경
- 로봇·앱 이름을 덕이(DEOKi)로 통일: 로고·제품명 `DEOKi`, 폴더·서버 등 이름 `deoki`, 문서 `덕이(DEOKi)`
- 배포 구성의 DB 이름·사용자·서버 폴더를 `deoki`로 변경 (아직 서버에 설치 전이라 옮길 데이터 없음)

### 2026-12-21 서버 설치와 앱 API
- deoki.kr(Lightsail 서울)에 서버 설치, HTTPS·자동 백업 설정, 덱스콤 샌드박스 연결
- 회원가입·아이디 중복 확인·아이디 찾기·비밀번호 찾기, 보호자 연결 코드·연결, 혈당측정기 조회·수정 API 추가 (앱 화면의 가짜 서버와 같은 모양)
- 팀원이 배포 서버 데이터로 개발하는 `npm run dev:server` 추가
- 시범 단계라 찾기·연결 코드에 시도 횟수 제한이 없음. 실제 사용자를 받기 전에 문자·이메일 인증과 시도 제한 추가 필요

## 다음 할 일
