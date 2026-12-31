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

## 검증 명령어 (예정, 아직 실행 금지)
코드가 없으므로 확정 스택 기준 예정 명령어임.

| 영역 | 예정 명령어 |
|---|---|
| backend/server | `cd backend/server && pytest` (pytest-django) |
| backend/gateway | `cd backend/gateway && pytest` |
| frontend | `cd frontend && npm run lint && npm run build` |
| ROS2 (로봇) | `cd physical/devices/care-robot/ros2_ws && colcon build && colcon test` |
| ROS2 (AI BOX) | `cd physical/devices/npu-aibox/ros2_ws && colcon build && colcon test` |
| contract | `pytest tests/contract` |
| SIL | `pytest tests/sil` (mock·MuJoCo 기반) |
| safety | `pytest tests/safety` |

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
