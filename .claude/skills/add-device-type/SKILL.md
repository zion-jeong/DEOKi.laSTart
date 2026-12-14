---
name: add-device-type
description: 로봇·AI BOX 외에 새 장비 종류를 추가할 때 사용
---

# add-device-type

## 먼저 읽을 파일
- 루트 AGENTS.md
- physical/AGENTS.md
- contracts/AGENTS.md

## 수정 가능 범위
- physical/devices/<새 장비>/ (physical/devices/_template 복사)
- contracts/devices/, contracts/schemas/ (새 장비 메시지)
- docs/HARDWARE.md, docs/PROTOCOL.md

## 금지 사항
- 실기기 배포·시리얼 쓰기·실기기 명령 발행 (사람 승인 필요)
- 안전 로직 우회, backend 코드 직접 import

## 채점 명령 (예정)
- `pytest tests/contract`
- `pytest tests/sil`
