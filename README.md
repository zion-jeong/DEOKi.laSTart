<div align="center">

<!-- [확인 필요] 대표 이미지 경로 -->
<img src="[확인 필요]" width="160" alt="덕이(DEOKi) 대표 이미지" />

# 덕이(DEOKi)

### 혼자 지내는 어르신의 낙상을 로봇이 먼저 알아채고, 보호자에게 바로 알려줘요

집 안을 다니는 반려로봇이 어르신의 낙상과 이상 자세를 살펴요.<br />
대답이 없으면 보호자·요양보호사 앱으로 알림을 보내요.

![status](https://img.shields.io/badge/상태-MVP_개발_전-lightgrey)
![version](https://img.shields.io/badge/버전-확인_필요-lightgrey)
![React](https://img.shields.io/badge/React-Vite_PWA-61DAFB)
![Django](https://img.shields.io/badge/Django-FastAPI-092E20)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1)
![ROS2](https://img.shields.io/badge/ROS2-Python-22314E)

[GitHub](https://github.com/zion-jeong/JINDOL.LASTART) · [시작하기](#시작하기) · [사용 방법](#사용-방법) · [문제 해결](#문제-해결)

</div>

---

> 지금은 폴더 뼈대와 문서만 있어요. 아래 기능은 **만들 예정인 기능**이에요. 아직 동작하는 코드는 없어요.

## 주요 기능

| 기능 | 할 수 있는 일 |
| :--- | :--- |
| **이상징후 감지·응급 알림** (메인) | 로봇 카메라로 낙상·이상 자세를 알아채요. 어르신께 먼저 괜찮은지 묻고, 대답이 없으면 보호자·요양보호사에게 알려요. |
| **덕이(DEOKi) 앱** | 로그인한 역할에 따라 화면이 달라져요. 어르신은 당사자 화면을, 보호자·요양보호사는 알림 내역과 로봇 상태를 봐요. |
| **연속혈당측정기(CGM) 연동** (부가) | CGM 값을 받아서 54 미만이거나, 70 미만인데 대답이 없으면 위급 알림을 보내요. 250 초과가 이어지면 보호자에게 알려요. |

영상은 로봇의 NPU AI BOX 안에서만 처리해요. 원본 영상은 집 밖으로 나가지 않고, 서버에는 이벤트만 보내요.

## 시작하기

### 지원 환경

| 환경 | 요구 사항 |
| :--- | :--- |
| 앱 | 반응형 웹앱(PWA). 지원 브라우저·OS 버전은 [확인 필요] |
| 로봇 | 외부에서 제공받는 로봇. 모델·사양은 [확인 필요] |
| AI BOX | NPU AI BOX (RK3588 + DEEPX DX-M1) |
| 이동 범위 | 계단 없는 집 안 평지 |
| CGM | 시제품: 덱스콤 샌드박스(가짜 환자 데이터) / 실제: 아이센스 케어센스 에어 (제휴 연동) |
| 개발 PC | OS·Python·Node.js 버전은 [확인 필요] |

### 설치

[확인 필요] 아직 설치할 코드가 없어요. 코드가 생기면 여기에 순서를 적을게요.

> 실제 로봇·AI BOX에 배포하거나 명령을 보내는 일은 사람이 승인한 뒤에만 해요. 자세한 내용은 `docs/HARNESS.md`를 보세요.

## 사용 방법

[확인 필요] 앱 화면이 아직 없어서 버튼 이름과 동작은 정해지지 않았어요.

| 조작 | 동작 |
| :--- | :--- |
| [확인 필요] | [확인 필요] |

## 문제 해결

지금 확인할 수 있는 건 개발 도구(Claude Code) 설정 관련 내용뿐이에요.

| 증상 | 확인할 내용 |
| :--- | :--- |
| "Claude Code가 프로젝트 규칙을 안 따르는 것 같아요" | Claude Code에서 `/status`를 입력하세요. **Setting sources**에 프로젝트 설정이 보이는지 확인하세요. |
| "막아둔 명령이 실행돼요" | 클라우드 스레드에서는 `.claude/settings.json` 권한 규칙이 적용되지 않아요. 로컬 Claude Code에서 프로젝트 루트를 열어 주세요. |
| "앱이 안 열려요" | [확인 필요] 앱이 아직 없어요. |

## 소스에서 실행하기

아직 코드가 없어서 아래 명령은 **예정 명령어**예요. 지금은 실행하지 마세요.

```bash
# backend
cd backend/server && pytest
cd backend/gateway && pytest

# frontend
cd frontend && npm run lint && npm run build

# ROS2 (로봇, AI BOX)
cd physical/devices/care-robot/ros2_ws && colcon build && colcon test
cd physical/devices/npu-aibox/ros2_ws && colcon build && colcon test

# 공통 테스트
pytest tests/contract
pytest tests/sil
pytest tests/safety
```

<details>
<summary><strong>프로젝트 구조</strong></summary>

```
lastart-care-robot/
├── AGENTS.md, CLAUDE.md     # 팀·AI 공통 규칙 (CLAUDE.md는 AGENTS.md를 불러옴)
├── .agents/                 # AI 코딩 도구 규칙·스킬·에이전트·훅
├── .claude/                 # Claude Code 권한 설정(settings.json)·스킬
├── contracts/               # 로봇·AI BOX·서버·앱이 함께 쓰는 메시지 형식
├── frontend/                # 덕이(DEOKi) 앱 (React + Vite + Tailwind CSS PWA)
├── backend/
│   ├── server/              # Django 메인 서버: 앱 API·회원·DB·알림
│   └── gateway/             # FastAPI: AI BOX 이벤트 수신·로봇 연동
├── ai/                      # YOLO 낙상 인식 학습·판정 규칙, 혈당 위급 판정
├── physical/
│   ├── devices/care-robot/  # 로봇 본체 (ROS2 Python)
│   ├── devices/npu-aibox/   # NPU AI BOX: YOLO 추론·응답 확인·서버 통신
│   ├── mock/                # 실기기 없이 쓰는 가짜 장비
│   └── simulator/mujoco/    # MuJoCo 시뮬레이션
├── docs/                    # PRD, ARCHITECTURE, PROGRESS, HARDWARE, PROTOCOL, SAFETY, HARNESS
└── tests/                   # unit, integration, contract, device_unit, sil, safety
```

전체 트리와 설명은 `docs/ARCHITECTURE.md`에 있어요.

</details>

## 검증 범위

**확인한 것**
- 위 폴더 구조가 실제로 만들어져 있어요.
- `.claude/settings.json`이 올바른 JSON인지 확인했어요.

**확인하지 못한 것**
- 앱, 서버, AI, 로봇 코드는 아직 없어서 동작을 확인하지 못했어요.
- 예정 명령어는 한 번도 실행하지 않았어요.
- `.claude/settings.json`의 차단 규칙이 실제로 막는지는 아직 점검하지 않았어요. 점검 방법은 `docs/HARNESS.md` 체크리스트를 보세요.
- 제공받을 로봇의 사양과 센서 목록은 아직 받지 못했어요.

---

<div align="center">
<sub>덕이(DEOKi)는 혼자 계신 어르신 곁을 지키는 LASTART 팀의 돌봄 반려로봇이에요.</sub>
</div>
