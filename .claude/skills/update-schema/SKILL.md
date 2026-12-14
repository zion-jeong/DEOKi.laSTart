---
name: update-schema
description: contracts/ 메시지 스키마(이벤트·상태·명령·알림·ROS2 메시지)를 추가하거나 바꿀 때 사용
---

# update-schema

## 먼저 읽을 파일
- 루트 AGENTS.md
- contracts/AGENTS.md

## 수정 가능 범위
- contracts/schemas/, contracts/ros2_msgs/, contracts/devices/
- 자동 생성 타입 재생성: backend/server/schemas, backend/gateway/app/schemas, frontend/src/types (codegen으로만)
- 영향받는 physical/ ROS2 코드

## 금지 사항
- 자동 생성 타입 직접 수정
- 관련 코드를 다른 변경으로 미루기

## 채점 명령 (예정)
- `pytest tests/contract`
- `cd frontend && npm run lint`
