# ARCHITECTURE

덕이(DEOKi) (LASTART). NPU AI BOX 기반 재가 돌봄 반려로봇.

## 데이터 흐름
로봇 카메라 → ROS2 → AI BOX(YOLO 추론·응답 확인) → WebSocket(이벤트만) → backend/gateway → backend/server → PostgreSQL → 앱(웹 푸시)
CGM → backend/server → PostgreSQL → 앱
긴급·원격 명령은 역방향: 앱 → server → gateway(command_guard 검증) → AI BOX(재검증) → 로봇
Wi-Fi 없는 집(대안): AI BOX ↔ 블루투스(BLE) ↔ 안드로이드 중계 앱 ↔ 휴대폰 데이터 ↔ gateway. 명령은 같은 command_guard 경로를 거침. 아이폰 미지원(애플 유료 멤버십 없음). 중계 앱 언어·위치는 로봇 단계에서 정함

## 폴더 구조
폴더별 설명(트리)은 `docs/FOLDER_STRUCTURE.md` 한 곳에만 적어요.

## 스키마 관리 규칙 (2026-12-14 확정)
- 메시지 형식은 `contracts/`에 한 번만 적음 (단일 기준)
- `contracts/codegen/` 도구가 형식을 읽어 Python 타입(`backend/server/schemas`, `backend/gateway/app/schemas`)과 JavaScript 타입(`frontend/src/types`)을 자동 생성
- 생성물은 손으로 고치지 않음. 바꿀 땐 `contracts/`를 고치고 다시 생성

## 모델 파일 관리 규칙 (2026-12-14 확정)
| 위치 | 담는 것 | 규칙 |
|---|---|---|
| `ai/vision/models/` | 학습 결과 원본 (실험용, 여러 버전) | 버전마다 이름 구분. 가중치 파일은 GitHub에 안 올림 |
| `physical/devices/npu-aibox/models/` | AI BOX에 올릴 DX-M1 변환본 1개 (최종 배포용) | 바꿀 때마다 같은 폴더의 `MODEL_SOURCE.md` 갱신 |

`MODEL_SOURCE.md`에 적는 것: 변환한 학습 결과 이름, 변환 날짜, 변환한 사람, 평가 결과(`ai/evals/` 기준)

## 데이터셋 관리 규칙 (2026-12-14 확정)
- 데이터셋 파일은 GitHub에 안 올림 (`.gitignore`). 출처·구성·라벨 수는 `ai/vision/datasets/README.md` 표에 기록
- 데이터를 추가·삭제·변경하면 같은 변경에서 이 표를 반드시 갱신

## 명령 처리 역할 분리 (2026-12-14 확정)
| 위치 | 하는 일 | 하지 않는 일 |
|---|---|---|
| backend/server/apps/commands | 앱 요청 접수, 권한 확인, 명령 생성, 이력 DB 기록, gateway로 전달 | 장비 검증, AI BOX로 직접 전송 |
| backend/gateway/app/safety/command_guard.py | 명령 검증 (허용 명령·값 범위·장비 상태) | 명령 생성, DB 기록 |
| backend/gateway/app/commands | 검증 통과한 명령만 AI BOX로 WebSocket 전송, 결과를 server로 회신 | 검증 생략, 명령 생성 |

## 안전 로직 위치
1. 서버: backend/gateway/app/safety/command_guard.py (명령 검증), heartbeat 끊김 감지
2. AI BOX: physical/devices/npu-aibox/ros2_ws/src/safety_supervisor (재검증, 서버 끊김 시 안전 상태)
3. 로봇: physical/devices/care-robot/ros2_ws/src/safety_stop (비상정지 최종 권한)

## 나중에 추가 예정
| 폴더 | 이유 |
|---|---|
| tests/e2e/ | MVP 이후 앱 전체 흐름 자동 테스트 |
| infra/ota/, infra/provisioning/ | 초기엔 USB 업로드·수동 등록 |
| tests/hil/ | docs/SAFETY.md 체크리스트로 수동 점검 대체 |
| .agents/agents/hardware-safety.md | 초기엔 reviewer.md가 겸임 |
| physical/devices/voice-kiosk/ | 해당 없음 (우리 MVP 장비는 돌봄 로봇 + AI BOX) |
| physical/simulator/wokwi/ | 해당 없음 (MuJoCo·mock으로 대체) |
