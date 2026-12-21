# frontend AGENTS.md

덕이(DEOKi) 앱. 전체 규칙은 루트 AGENTS.md.

## 스택
- React(JavaScript) + Vite + Tailwind CSS 반응형 웹앱(PWA)
- 앱↔서버 HTTPS, 알림은 웹 푸시

## 역할
- 로그인 역할별 화면 분리: `pages/senior`(당사자), `pages/caregiver`(보호자·요양보호사), `pages/auth`
- 보호자·요양보호사: 알림 내역, 로봇 상태 모니터링·원격 제어, CGM 혈당 추이

## 수정 규칙
- 스키마는 `contracts/`에서만 직접 수정. 생성물은 `contracts/codegen/` 도구로만 다시 만듦 (손으로 고치면 서로 형식이 어긋남)
- `src/types`는 contracts 자동 생성 타입. 직접 수정 금지
- `contracts/` 스키마가 바뀌면 `src/types`를 같은 변경에서 함께 갱신
- 서버 호출은 `src/api`에 모음
- 혈당 문구는 "안내·알림" 표현만 (진단·처방 표현 금지)
- 실제 비밀키 커밋 금지

## 검증 명령어 (예정, 아직 실행 금지)
- `cd frontend && npm run lint && npm run build`
