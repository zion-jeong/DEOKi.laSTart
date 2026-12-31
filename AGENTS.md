# AGENTS.md

덕이(DEOKi) (LASTART) 재가 돌봄 반려로봇. 폴더별 설명은 docs/FOLDER_STRUCTURE.md, 데이터 흐름·역할 분담은 docs/ARCHITECTURE.md.

## 확정 스택
- 프론트: React(JavaScript) + Vite + Tailwind CSS 반응형 PWA
- 서버: Django(backend/server, 메인·회원·알림), FastAPI(backend/gateway, AI BOX 이벤트 수신·로봇 연동)
- DB: PostgreSQL / 인프라: Docker, AWS Lightsail 서울 서버 한 대 (infra/)
- AI: YOLO (NPU AI BOX 온디바이스, RK3588 + DEEPX DX-M1)
- 로봇 SW: ROS2 Python / 시뮬: MuJoCo
- 통신: 로봇↔AI BOX ROS2(DDS), AI BOX→서버 WebSocket, 앱↔서버 HTTPS, 알림 웹 푸시
- 집 연결: 기본 집 Wi-Fi. Wi-Fi 없는 집만 AI BOX↔안드로이드 중계 앱 블루투스(BLE)→휴대폰 데이터→서버 (아이폰 미지원, 핫스팟·유심 안 씀)
- 사용 안 함: MQTT, n8n, Supabase, Next.js

## 폴더 역할
- `.agents/` AI 코딩 도구 규칙·에이전트·훅 (스킬은 `.claude/skills/`)
- `contracts/` 로봇·AI BOX·서버·앱 공통 메시지 형식 (단일 기준)
- `frontend/` 덕이(DEOKi) 앱 (당사자 / 보호자·요양보호사 화면)
- `backend/server/` Django 메인 서버 / `backend/gateway/` FastAPI 디바이스 게이트웨이
- `ai/` YOLO 학습·판정 규칙·평가, 혈당 위급 판정 (실행은 AI BOX)
- `physical/` 로봇·AI BOX ROS2 코드, 드라이버, mock, MuJoCo 시뮬, 하드웨어 자료
- `infra/` 인터넷 서버 배포 구성 (Docker Compose, Caddy, 백업)
- `tests/` unit, integration, contract, device_unit, sil, safety
- `docs/` PRD, 구조, 진행, 하드웨어, 프로토콜, 안전

## 수정 규칙
- `contracts/` 스키마를 바꾸면 `backend/server/schemas`, `backend/gateway/app/schemas`, `frontend/src/types`, `physical/` ROS2 코드를 같은 변경에서 함께 수정
- 자동 생성 타입 폴더(위 schemas, types)는 직접 수정 금지
- `physical/` 코드는 backend 코드를 직접 import하지 않음. `contracts/` 형식(ROS2·WebSocket)으로만 통신
- 장비로 가는 모든 명령은 `backend/gateway/app/safety/command_guard.py`를 반드시 거침
- 로봇 `safety_stop`이 최종 정지 권한, AI BOX `safety_supervisor`가 재검증. 우회 금지
- 실기기 ROS2 노드 배포·모델 배포·시리얼 쓰기·실제 장비 명령 발행은 사람 승인 없이 절대 실행 금지
- 실제 비밀키·기기 인증서 커밋 금지. `.env.example`에는 키 이름만
- 원본 영상은 AI BOX 안에서만 처리. 서버 전송·저장 금지
- 혈당 문구는 "안내·알림" 표현만 (진단·처방 표현 금지)
- 새 장비는 `physical/devices/_template`를 복사해 추가

## AI 작업 원칙
### 판단
- 사실과 근거로 판단. 더 단순한 방법이 있거나 필요하면 반대 의견 제시
- 틀리거나 근거 약한 부분은 어디가 왜인지 구체적으로. 새 근거 없으면 판단 유지
- 확인된 사실, 추론, 미검증 구분
- 가정하지 않기. 필요한 가정은 명시, 헷갈리는 점 숨기지 않기, 트레이드오프 드러내기
- 해석이 여러 개면 조용히 고르지 말고 제시

### 작업
- 속도보다 신중함. 사소한 작업은 상황 판단
- 불분명하면 멈추고 무엇이 헷갈리는지 말한 뒤 질문. 결과가 달라지는 정보만 질문
- 코드·환경 확인 후 시작. 작업을 검증 가능한 목표로 바꿈
  - 검증 추가 → 잘못된 입력 테스트 작성 후 통과
  - 버그 수정 → 재현 테스트 작성 후 통과
  - 리팩터 → 전후 모두 테스트 통과
- 여러 단계 작업은 짧은 계획 먼저 ("1. 단계 → 검증: 확인 방법"). 검증될 때까지 반복
- 파일 생성 전 묻기. 계획에서 승인한 파일은 재확인 없이 생성
- 번호·절차는 공식 출처 확인 후 안내
- 삭제, DB 초기화, 권한 변경, 비용 발생 작업은 영향·복구 설명 후 확인

### 코드
- 문제를 푸는 최소 코드. 요청 이상 기능, 한 번만 쓰는 코드의 추상화, 요청 안 한 유연성·설정 옵션, 일어날 수 없는 상황의 예외 처리 금지
- 200줄이 50줄로 가능하면 다시 작성
- 없는 API·패키지 생성 금지, 의사 코드 표시
- 꼭 필요한 곳만 수정. 주변 코드·주석·포맷 "개선", 고장 안 난 코드 리팩터 금지
- 기존 스타일·컨벤션 따름. 호환성 유지. 바뀐 모든 줄이 요청으로 직접 이어져야 함
- 내 변경으로 안 쓰게 된 import·변수·함수만 제거. 관련 없는 기존 죽은 코드는 알리기만, 삭제 금지
- 핵심 구조·범위·버전 변경, 의존성 추가는 동의 후
- 전체 구현 시 핵심 로직 생략 금지, 환경변수·설치·실행 명령 제공
- 임시 우회보다 근본 해결. 원인 미확정 시 후보와 확인 방법 제시

### 검증
- 실행한 명령과 결과 제시. 안 한 테스트를 성공으로 표현 금지
- 검증 못 한 항목은 방법 명시
- 변동 정보는 공식 문서·릴리스 노트 확인, 출처 제공

## 검증 명령어
"실행 가능"은 코드와 테스트가 있어 지금 실행하는 명령어, "예정"은 코드가 아직 없어 실행하지 않는 명령어.

| 영역 | 명령어 | 상태 |
|---|---|---|
| backend/server | `cd backend/server && pytest` (pytest-django, `.venv` 활성화 후) | 실행 가능 |
| backend/gateway | `cd backend/gateway && pytest` | 예정 |
| frontend | `cd frontend && npm run lint && npm run build` | 실행 가능 |
| ROS2 (로봇) | `cd physical/devices/care-robot/ros2_ws && colcon build && colcon test` | 예정 |
| ROS2 (AI BOX) | `cd physical/devices/npu-aibox/ros2_ws && colcon build && colcon test` | 예정 |
| contract | `pytest tests/contract` | 예정 |
| SIL | `pytest tests/sil` (mock·MuJoCo 기반) | 예정 |
| safety | `pytest tests/safety` | 예정 |

하네스 구성과 점검은 docs/HARNESS.md 참조

## AI 에이전트 Git 규칙
- 브랜치 흐름은 3단계: 작업 브랜치 → `develop` → `main`
- AI는 작업 브랜치에서 작업하고, 작업 브랜치와 `develop`에 push·병합 가능 (브랜치 이름 명시)
- 단, 안전 검토 필수 경로(docs/GIT_WORKFLOW.md 6번)를 바꾼 작업은 사람 승인 후 `develop`에 병합
- AI는 `main`에 커밋·push·병합 금지. `main` 병합은 관리자가 PR을 승인해 직접 함
- force push·브랜치 삭제 금지
- 커밋 메모는 `.gitmessage` 양식(제목 + 무엇을·왜·확인·영향)을 따름
- main 배포 PR 전에 `frontend/package.json` 버전과 `CHANGELOG.md`를 올림 (docs/GIT_WORKFLOW.md 9번)
- 자세한 내용은 docs/GIT_WORKFLOW.md 참조

## 폴더 구조 문서 갱신 규칙
- 폴더를 추가·삭제·이름 변경하면 같은 변경 안에서 docs/FOLDER_STRUCTURE.md 트리·주석과 "마지막 갱신" 날짜를 함께 고침
- 주석은 초보자도 알 수 있게 "무엇을 넣는 곳인지" 자세히 씀
