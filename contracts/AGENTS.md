# contracts AGENTS.md

공통 메시지 형식의 단일 기준. 전체 규칙은 루트 AGENTS.md.

## 수정 규칙
- 스키마는 `contracts/`에서만 직접 수정. 생성물은 `contracts/codegen/` 도구로만 다시 만듦 (손으로 고치면 서로 형식이 어긋남)
- 생성 대상: `backend/server/schemas`(Python), `backend/gateway/app/schemas`(Python), `frontend/src/types`(JavaScript)
- 스키마를 바꾸면 `backend/server/schemas`, `backend/gateway/app/schemas`, `frontend/src/types`, `physical/` ROS2 코드를 같은 변경에서 함께 수정
- 자동 생성 타입은 `codegen/`으로 만들고, 생성물은 직접 수정 금지

## 검증 명령어 (예정, 아직 실행 금지)
- `pytest tests/contract`
