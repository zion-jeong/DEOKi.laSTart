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
- 덱스콤 OAuth 연결, 혈당 수신·저장 (`sync_dexcom`)
- 미완료: 실제 덱스콤 앱 키로 연결 확인

## 다음 할 일
