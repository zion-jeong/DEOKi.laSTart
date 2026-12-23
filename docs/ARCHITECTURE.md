# ARCHITECTURE

덕이(DEOKi) (LASTART). NPU AI BOX 기반 재가 돌봄 반려로봇.

## 데이터 흐름
로봇 카메라 → ROS2 → AI BOX(YOLO 추론·응답 확인) → WebSocket(이벤트만) → backend/gateway → backend/server → PostgreSQL → 앱(웹 푸시)
CGM → backend/server → PostgreSQL → 앱
긴급·원격 명령은 역방향: 앱 → server → gateway(command_guard 검증) → AI BOX(재검증) → 로봇
Wi-Fi 없는 집(대안): AI BOX ↔ 블루투스(BLE) ↔ 안드로이드 중계 앱 ↔ 휴대폰 데이터 ↔ gateway. 명령은 같은 command_guard 경로를 거침. 아이폰 미지원(애플 유료 멤버십 없음). 중계 앱 언어·위치는 로봇 단계에서 정함

## 폴더 구조
```
lastart-care-robot/
├── AGENTS.md                        # 공통: 팀·AI 공통 규칙, 폴더 역할, 예정 검증 명령어
├── README.md                        # 공통: 프로젝트 소개
├── .claude/                         # Claude Code 설정
│   ├── settings.json                # 위험 명령 차단·허용 (docs/HARNESS.md)
│   └── skills/                      # 스킬: add-device-type, update-schema, eval-fall-detection
├── .agents/                         # 에이전트: AI 코딩 도구 설정
│   ├── rules/                       # 코딩 규칙·금지 사항
│   ├── agents/                      # 역할별 에이전트 정의 (reviewer가 초기 안전 검토 겸임)
│   └── hooks/                       # 실행 전후 검사 (실기기 명령 자동 차단)
├── contracts/                       # 공유 스키마: 로봇·AI BOX·서버·앱 메시지 형식의 단일 기준
│   ├── schemas/events/              # AI BOX→서버 이벤트 (낙상 감지, 응답 확인 결과)
│   ├── schemas/telemetry/           # AI BOX→서버 상태 (배터리, 위치, 연결 상태)
│   ├── schemas/commands/            # 서버→AI BOX 명령 (호출, 음성 안내, 정지)
│   ├── schemas/alerts/              # 서버→앱 알림 (이상징후, 혈당 위급)
│   ├── ros2_msgs/                   # 로봇↔AI BOX ROS2 메시지·토픽 정의
│   ├── devices/                     # 디바이스 종류별 지원 메시지 목록
│   └── codegen/                     # 스키마→Python·JS 타입 자동 생성 도구
├── frontend/                        # 프론트: 덕이(DEOKi) 앱 (React+Vite+Tailwind PWA)
│   ├── public/                      # 아이콘, manifest, 웹 푸시용 서비스워커
│   └── src/
│       ├── pages/auth/              # 로그인·회원가입·역할 선택
│       ├── pages/senior/            # 당사자 화면 (괜찮아요 응답 버튼, 오늘 상태)
│       ├── pages/caregiver/alerts/  # 보호자·요양보호사: 알림 내역·처리 상태
│       ├── pages/caregiver/robot/   # 보호자·요양보호사: 로봇 상태 모니터링·원격 제어
│       ├── pages/caregiver/glucose/ # 보호자·요양보호사: CGM 혈당 추이·위급 기록
│       ├── components/ui/           # 공통 부품 (노인용 큰 글씨·큰 버튼)
│       ├── components/charts/       # 혈당 그래프
│       ├── components/device/       # 로봇 상태 배지·제어 버튼
│       ├── api/                     # server API 호출 함수
│       ├── hooks/                   # 로그인 상태·푸시 구독 등 공통 로직
│       └── types/                   # contracts 자동 생성 타입 (직접 수정 금지)
├── backend/
│   ├── server/                      # Django 메인 서버: 앱 API·회원·DB·알림 발송
│   │   ├── config/                  # Django 설정 (settings, urls)
│   │   ├── apps/accounts/           # 회원·역할별 권한(당사자/보호자/요양보호사)·보호 관계
│   │   ├── apps/devices/            # 로봇·AI BOX 등록·소유자 연결·상태 조회
│   │   ├── apps/events/             # 이상징후 이벤트 저장·조회
│   │   ├── apps/alerts/             # 무응답 시 알림 규칙·웹 푸시 발송
│   │   ├── apps/glucose/            # CGM 수치 저장·위급 구간 판정 호출
│   │   ├── apps/commands/           # 명령 생성·이력 기록 (앱 요청 접수, 검증·전송 안 함)
│   │   ├── integrations/cgm/dexcom_sandbox/ # 시제품: 덱스콤 샌드박스(가짜 환자 데이터)
│   │   ├── integrations/cgm/caresens_air/   # 실제: 아이센스 케어센스 에어 제휴 연동 자리
│   │   └── schemas/                 # contracts 자동 생성 타입 (직접 수정 금지)
│   └── gateway/                     # FastAPI 디바이스 게이트웨이: AI BOX 이벤트 수신·로봇 연동
│       └── app/
│           ├── ws/                  # AI BOX WebSocket 접속·인증·메시지 수신
│           ├── ingest/              # 이벤트·상태 검증 후 server로 전달
│           ├── commands/            # command_guard 검증 통과한 명령만 AI BOX로 WebSocket 전송
│           ├── safety/              # command_guard.py(명령 검증)·heartbeat 끊김 감지
│           └── schemas/             # contracts 자동 생성 타입 (직접 수정 금지)
├── ai/                              # AI: 모델·판단 로직 (개발은 여기, 실행은 AI BOX)
│   ├── vision/datasets/             # 낙상·이상자세 데이터 (GitHub 미업로드, README.md에 출처·구성·라벨 수 기록)
│   ├── vision/training/             # YOLO 학습 설정
│   ├── vision/models/               # 학습 결과 원본 (여러 버전, GitHub 미업로드)
│   ├── vision/rules/                # 낙상 판정 규칙 (쓰러짐 유지 시간 등)
│   ├── glucose/                     # 혈당 위급 판정 (54 미만, 70 미만+무응답, 250 초과 지속)
│   ├── llm/                         # LLM 호출 래퍼 (추후)
│   ├── prompts/                     # 프롬프트 템플릿 (추후: 말벗·리포트)
│   ├── agents/                      # LLM 에이전트 (추후)
│   └── evals/                       # 평가셋: 낙상 인식 정확도·오탐률
├── physical/                        # 피지컬: 디바이스 쪽 코드·하드웨어 자료
│   ├── devices/_template/           # 새 디바이스 추가용 빈 틀 (복사해서 사용)
│   ├── devices/care-robot/          # 덕이(DEOKi) 로봇 본체 (2족보행 오리 로봇) (외부 제공)
│   │   ├── provided/                # 제공받은 로봇 모델·SDK·문서 원본 (수정 금지)
│   │   ├── config/                  # 관절·카메라·IMU 설정값
│   │   └── ros2_ws/src/
│   │       ├── camera_pub/          # 카메라 영상→ROS2 토픽 발행 (AI BOX로)
│   │       ├── locomotion/          # 집 안 평지 이동 (계단 제외)
│   │       ├── voice_io/            # 마이크·스피커 (응답 확인용 음성)
│   │       └── safety_stop/         # 비상정지·AI BOX 끊김 시 제자리 정지 (최종 권한)
│   ├── devices/npu-aibox/           # NPU AI BOX (RK3588 + DEEPX DX-M1)
│   │   ├── config/                  # 기기 ID·서버 주소·인증키 이름
│   │   ├── models/                  # AI BOX 배포용 DX-M1 변환본 1개 + MODEL_SOURCE.md
│   │   ├── launch/                  # AI BOX 노드 실행 설정
│   │   └── ros2_ws/src/
│   │       ├── fall_detection/      # 영상→YOLO 추론→낙상 판정 (영상은 여기서만 처리)
│   │       ├── response_check/      # 당사자에게 묻고 응답 확인, 무응답 판정
│   │       ├── server_link/         # gateway WebSocket 클라이언트 (이벤트만 전송)
│   │       └── safety_supervisor/   # 서버 명령 재검증·서버 끊김 시 안전 상태 유지
│   ├── drivers/                     # 센서·액추에이터 드라이버 (제공 SDK 감싸기)
│   ├── mock/                        # 실기기 없이 개발용 가짜 로봇·가짜 AI BOX (mock_device.py 자리)
│   ├── simulator/mujoco/            # MuJoCo: 로봇 모델·집 안 평지 환경·낙상 시나리오
│   ├── hardware/specs/              # 로봇·AI BOX 사양서
│   ├── hardware/wiring/             # 로봇↔AI BOX 연결도
│   └── hardware/exterior/           # 진돗개 외피 디자인 자료
├── infra/                           # 인터넷 서버 배포: Docker Compose, Caddy(HTTPS), 백업 (AWS Lightsail 서울)
├── docs/
│   ├── PRD.md                       # 기능 요구사항
│   ├── ARCHITECTURE.md              # 이 문서: 폴더 구조·데이터 흐름
│   ├── PROGRESS.md                  # 진행 기록·다음 할 일
│   ├── HARDWARE.md                  # 하드웨어 구성도
│   ├── PROTOCOL.md                  # ROS2·WebSocket·HTTPS 통신 명세
│   ├── SAFETY.md                    # 안전 수칙·실기기 수동 점검 체크리스트
│   └── decisions/                   # 기술 결정 기록
└── tests/
    ├── unit/                        # 함수 단위 (혈당 판정, 낙상 규칙)
    ├── integration/                 # server↔gateway↔DB 연결
    ├── contract/                    # 메시지가 contracts 스키마를 지키는지
    ├── device_unit/                 # ROS2 노드 단위 테스트
    ├── sil/                         # mock·MuJoCo로 전체 흐름 시뮬
    └── safety/                      # 비상정지·통신 끊김 시 정지 확인
```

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
| infra/github-actions/ | CI는 코드가 생긴 뒤 추가 |
| infra/ota/, infra/provisioning/ | 초기엔 USB 업로드·수동 등록 |
| tests/hil/ | docs/SAFETY.md 체크리스트로 수동 점검 대체 |
| .agents/agents/hardware-safety.md | 초기엔 reviewer.md가 겸임 |
| physical/devices/voice-kiosk/ | 해당 없음 (우리 MVP 장비는 돌봄 로봇 + AI BOX) |
| physical/simulator/wokwi/ | 해당 없음 (MuJoCo·mock으로 대체) |
