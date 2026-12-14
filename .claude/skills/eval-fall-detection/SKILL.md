---
name: eval-fall-detection
description: YOLO 낙상·이상자세 인식 모델이나 판정 규칙을 평가할 때 사용
---

# eval-fall-detection

## 먼저 읽을 파일
- 루트 AGENTS.md
- ai/AGENTS.md

## 수정 가능 범위
- ai/evals/, ai/vision/rules/, ai/vision/training/
- tests/unit/ (판정 규칙 테스트)

## 금지 사항
- 원본 영상 커밋·외부 전송
- AI BOX 모델 배포 (사람 승인 필요)
- 실패하는 테스트·평가 항목 삭제

## 채점 명령 (예정)
- `pytest tests/unit`
