# tests AGENTS.md

테스트 영역. 전체 규칙은 루트 AGENTS.md.

## 수정 규칙
- 실기기 없이 mock·MuJoCo 기반으로 검증
- 실패 테스트 삭제·건너뛰기 금지
- 실제 장비 명령 발행은 사람 승인 없이 절대 실행 금지

## 검증 명령어 (예정, 아직 실행 금지)
- `pytest tests/contract`
- `pytest tests/sil` (mock·MuJoCo 기반)
- `pytest tests/safety`
