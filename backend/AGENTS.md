# backend AGENTS.md

서버 영역. 전체 규칙은 루트 AGENTS.md.

## 스택
- `server/` Django: 메인 서버 (앱 API·회원·DB·웹 푸시 알림, CGM 연동)
- `gateway/` FastAPI: 디바이스 게이트웨이 (AI BOX WebSocket 이벤트 수신·명령 전달)
- DB: PostgreSQL

## 수정 규칙
- 스키마는 `contracts/`에서만 직접 수정. 생성물은 `contracts/codegen/` 도구로만 다시 만듦 (손으로 고치면 서로 형식이 어긋남)
- `server/schemas`, `gateway/app/schemas`는 contracts 자동 생성 타입. 직접 수정 금지
- `contracts/` 스키마가 바뀌면 위 schemas를 같은 변경에서 함께 갱신
- 명령 처리 역할 분리 (상세: docs/ARCHITECTURE.md "명령 처리 역할 분리")
  · `server/apps/commands`: 앱 요청 접수·권한 확인·명령 생성·이력 기록. 장비 검증·직접 전송 금지
  · `gateway/app/safety/command_guard.py`: 명령 검증만
  · `gateway/app/commands`: 검증 통과한 명령만 AI BOX로 WebSocket 전송. 명령 생성 금지
- 장비로 가는 모든 명령은 `gateway/app/safety/command_guard.py`를 반드시 거침. 우회 금지
- 실제 장비 명령 발행은 사람 승인 없이 절대 실행 금지
- 원본 영상을 받거나 저장하지 않음. AI BOX에서 온 이벤트만 다룸
- 혈당 문구는 "안내·알림" 표현만 (진단·처방 표현 금지)
- 실제 비밀키·기기 인증서 커밋 금지. `.env.example`에는 키 이름만

## 검증 명령어
- `cd backend/server && pytest` (pytest-django, `.venv` 활성화 후): 실행 가능
- `cd backend/gateway && pytest`: 예정 (코드 없음, 실행 안 함)
