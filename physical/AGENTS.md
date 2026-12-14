# physical AGENTS.md

피지컬 영역. 전체 규칙은 루트 AGENTS.md.

## 구성
- `devices/care-robot/`: 외부 제공 로봇 본체, ROS2 Python
- `devices/npu-aibox/`: NPU AI BOX (RK3588 + DEEPX DX-M1), YOLO 추론·응답 확인·서버 통신
- `mock/`, `simulator/mujoco/`: 실기기 없이 개발·테스트
- 통신: 로봇↔AI BOX ROS2(DDS), AI BOX→서버 WebSocket

## 수정 규칙
- backend 코드를 직접 import하지 않음. `contracts/` 형식(ROS2·WebSocket)으로만 통신
- `contracts/` 스키마가 바뀌면 ROS2 코드를 같은 변경에서 함께 수정
- 로봇 `safety_stop`이 최종 정지 권한, AI BOX `safety_supervisor`가 재검증. 우회 금지
- 실기기 ROS2 노드 배포·모델 배포·시리얼 쓰기·실제 장비 명령 발행은 사람 승인 없이 절대 실행 금지
- 원본 영상은 AI BOX 안에서만 처리
- 기기 인증서·비밀키 커밋 금지
- 새 장비는 `devices/_template`를 복사해 추가
- `devices/npu-aibox/models/`에는 배포용 변환본 1개만. 바꿀 때마다 `MODEL_SOURCE.md` 갱신 (학습 원본은 `ai/vision/models/`)

## 검증 명령어 (예정, 아직 실행 금지)
- `cd physical/devices/care-robot/ros2_ws && colcon build && colcon test`
- `cd physical/devices/npu-aibox/ros2_ws && colcon build && colcon test`
