## 작업 내용
<!-- 무엇을 왜 했는지 한두 줄 -->

## 변경 사항
- 

## 확인 사항 (실행한 채점 명령)
<!-- 실행한 명령에 체크하고 결과를 적어 주세요. AGENTS.md "검증 명령어" 참고 -->
- [ ] `pytest` (backend/server, backend/gateway)
- [ ] `npm run lint` / `npm run build` (frontend)
- [ ] `colcon build && colcon test` (physical ROS2)
- [ ] `pytest tests/contract` / `tests/sil` / `tests/safety`
- 결과:
- [ ] (main으로 가는 PR만) `frontend/package.json` 버전과 `CHANGELOG.md`를 올렸나요? (docs/GIT_WORKFLOW.md 9번)

## 안전 체크
<!-- 하나라도 "예"면 안전 검토 필수 (docs/GIT_WORKFLOW.md 6번) -->
- [ ] 안전 검토 필수 경로(physical/, contracts/, server·gateway commands, gateway safety, .claude/settings.json)를 바꿨나요?
- [ ] 실기기(로봇·AI BOX) 동작에 영향이 있나요?
- [ ] ROS2 토픽·WebSocket 메시지 형식이나 명령에 영향이 있나요?
- [ ] command_guard·safety_supervisor·safety_stop 동작에 영향이 있나요?
- [ ] 실기기 테스트를 했다면, docs/SAFETY.md 체크리스트대로 사람이 직접 했나요?

## 관련 이슈
<!-- 예: close #12 -->
