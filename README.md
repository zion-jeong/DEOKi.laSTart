<div align="center">

<!-- [확인 필요] 대표 이미지 경로 -->
<img src="[확인 필요]" width="160" alt="덕이(DEOKi) 대표 이미지" />

# 덕이(DEOKi)

### 혼자 지내는 어르신의 낙상을 로봇이 먼저 알아채고, 보호자에게 바로 알려줘요

집 안을 다니는 반려로봇이 어르신의 낙상과 이상 자세를 살펴요.<br />
대답이 없으면 보호자·요양보호사 앱으로 알림을 보내요.

![status](https://img.shields.io/badge/상태-시제품_개발_중-lightgrey)
[![version](https://img.shields.io/badge/버전-CHANGELOG_참고-lightgrey)](CHANGELOG.md)
![React](https://img.shields.io/badge/React-Vite_PWA-61DAFB)
![Django](https://img.shields.io/badge/Django-FastAPI-092E20)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1)
![ROS2](https://img.shields.io/badge/ROS2-Python-22314E)

[GitHub](https://github.com/zion-jeong/DEOKi.laSTart) · [시작하기](#시작하기) · [사용 방법](#사용-방법) · [문제 해결](#문제-해결)

</div>

---

> 앱과 서버는 시제품으로 [deoki.kr](https://deoki.kr)에 배포되어 있어요 (회원·보호자 연결·혈당·알림·SOS). 로봇·AI BOX의 낙상 감지는 아직 만들기 전이에요.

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

- 서버(Django): `backend/README.md`
- 앱(React): `frontend/README.md`
- 배포 서버(Lightsail): `infra/README.md`

> 실제 로봇·AI BOX에 배포하거나 명령을 보내는 일은 사람이 승인한 뒤에만 해요. 자세한 내용은 `docs/HARNESS.md`를 보세요.

## 사용 방법

[deoki.kr](https://deoki.kr)에서 가입할 때 고른 역할(어르신 / 보호자)에 따라 화면이 달라져요. 화면 흐름은 `frontend/README.md`에 있어요.

## 문제 해결

| 증상 | 확인할 내용 |
| :--- | :--- |
| "Claude Code가 프로젝트 규칙을 안 따르는 것 같아요" | Claude Code에서 `/status`를 입력하세요. **Setting sources**에 프로젝트 설정이 보이는지 확인하세요. |
| "막아둔 명령이 실행돼요" | 클라우드 스레드에서는 `.claude/settings.json` 권한 규칙이 적용되지 않아요. 로컬 Claude Code에서 프로젝트 루트를 열어 주세요. |

## 소스에서 실행하기

지금 실행할 수 있는 검사예요.

```bash
# backend/server (.venv 활성화 후)
cd backend/server && pytest

# frontend
cd frontend && npm run lint && npm run build
```

아래는 코드가 생기면 쓸 **예정 명령어**예요. 아직 실행하지 않아요.

```bash
# backend/gateway
cd backend/gateway && pytest

# ROS2 (로봇, AI BOX)
cd physical/devices/care-robot/ros2_ws && colcon build && colcon test
cd physical/devices/npu-aibox/ros2_ws && colcon build && colcon test

# 공통 테스트
pytest tests/contract
pytest tests/sil
pytest tests/safety
```

## 프로젝트 구조

폴더별 설명은 `docs/FOLDER_STRUCTURE.md`, 데이터 흐름은 `docs/ARCHITECTURE.md`에 있어요.

## 검증 범위

**확인한 것 (2026-12-31)**
- `backend/server` 자동 검사 226개 통과, `frontend` lint·build 통과
- `.claude/settings.json`이 올바른 JSON인지 확인했어요.

**확인하지 못한 것**
- gateway, AI, 로봇·AI BOX 코드는 아직 없어서 동작을 확인하지 못했어요.
- 예정 명령어는 한 번도 실행하지 않았어요.
- `.claude/settings.json`의 차단 규칙이 실제로 막는지는 아직 점검하지 않았어요. 점검 방법은 `docs/HARNESS.md` 체크리스트를 보세요.
- 제공받을 로봇의 사양과 센서 목록은 아직 받지 못했어요.

---

<div align="center">
<sub>덕이(DEOKi)는 혼자 계신 어르신 곁을 지키는 LASTART 팀의 돌봄 반려로봇이에요.</sub>
</div>
