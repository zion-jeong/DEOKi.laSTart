# FOLDER_STRUCTURE

프로젝트 폴더가 각각 무슨 일을 하는지 초보자도 알 수 있게 정리한 문서예요.
마지막 갱신: 2026-12-31

## 이 문서 갱신 규칙 (사람·AI 공통)
- 폴더를 **추가·삭제·이름 변경**하면, 같은 변경(같은 커밋·PR) 안에서 이 문서의 트리와 주석을 고쳐요.
- 주석은 "무엇을 넣는 곳인지"를 처음 보는 사람도 알 수 있게 써요. 예시를 하나 넣으면 더 좋아요.
- 맨 위 "마지막 갱신" 날짜도 바꿔요.
- 구조의 이유·데이터 흐름은 `docs/ARCHITECTURE.md`, 여기는 폴더 설명만 다뤄요.

> 모든 영역 폴더에는 `README.md`(사람용 소개), `AGENTS.md`(AI·팀 규칙), `CLAUDE.md`(Claude Code가 AGENTS.md를 읽게 하는 한 줄)가 있어요. 아래 트리에서는 생략했어요.
> 빈 폴더에는 `.gitkeep`이 들어 있어요. Git은 빈 폴더를 저장하지 않아서, 폴더를 남기려고 넣는 빈 파일이에요.

```
DEOKi.laSTart/
├── AGENTS.md            # 모든 팀원·AI가 지킬 공통 규칙 (폴더 역할, 수정 규칙, 검증 명령, Git 규칙)
├── CLAUDE.md            # Claude Code가 AGENTS.md를 읽게 연결하는 한 줄짜리 파일
├── README.md            # 처음 보는 사람용 프로젝트 소개·실행 방법
├── CHANGELOG.md         # main 배포 버전별 바뀐 내용 기록 (예: v0.2.0에 무엇이 들어갔는지). 규칙은 docs/GIT_WORKFLOW.md 9번
├── .gitignore           # GitHub에 올리면 안 되는 파일 목록 (비밀 키, 데이터셋·모델 가중치, 빌드 결과물)
├── .gitattributes       # 리눅스 서버용 파일의 줄바꿈 방식 지정 (Windows에서 받아도 깨지지 않게)
├── .env.example         # 비밀 키 "이름"만 적은 견본. 팀원이 복사해서 자기 .env를 만들고 값을 채움
├── .gitmessage          # 커밋 메모 양식 (제목 + 무엇을·왜·확인·영향). git config commit.template .gitmessage 로 사용
├── .github/
│   ├── CODEOWNERS                # main에 합칠 때 승인해야 하는 사람(관리자) 지정
│   ├── pull_request_template.md  # PR 올릴 때 자동으로 뜨는 양식. 무엇을 바꿨는지, 로봇 안전에 영향 있는지 체크
│   └── workflows/                # GitHub가 자동으로 돌리는 작업 (GitHub Actions)
│       ├── version-check.yml     # main으로 가는 PR에서 버전을 올렸는지, CHANGELOG에 적었는지 검사
│       └── release.yml           # main에 병합되면 버전 태그(예: v0.2.0)와 Release를 자동으로 만듦
├── .agents/             # AI 코딩 도구 공용 규칙 보관함
│   ├── rules/           # 코딩 규칙·금지 사항 (예: 실기기 명령 전 사람 승인)
│   ├── hooks/           # AI가 명령 실행 전후 자동 검사하는 스크립트 자리
│   └── agents/          # 역할별 AI 설정 (예: 코드 리뷰 담당. 초기엔 reviewer가 안전 검토 겸임)
├── .claude/
│   ├── settings.json    # Claude Code 잠금장치. .env 읽기, git push, 로봇 직접 명령 등을 차단 (설명: docs/HARNESS.md)
│   └── skills/          # 자주 하는 일의 작업 순서표 (SKILL.md)
│       ├── add-device-type/      # 새 장비(로봇 종류 등) 추가 순서
│       ├── update-schema/        # 메시지 형식(contracts) 바꿀 때 순서
│       └── eval-fall-detection/  # 낙상 인식 정확도 평가 순서
│
├── contracts/           # 로봇·AI BOX·서버·앱이 주고받는 데이터의 "약속". 형식은 여기만 직접 고침
│   ├── schemas/
│   │   ├── events/      # AI BOX → 서버: "낙상 발생", "응답 없음" 같은 사건
│   │   ├── telemetry/   # AI BOX → 서버: 배터리, 위치, 연결 상태 같은 주기적 상태값
│   │   ├── commands/    # 서버 → AI BOX: "호출", "음성 안내", "멈춰" 같은 명령
│   │   └── alerts/      # 서버 → 앱: 보호자·요양보호사에게 보낼 알림 내용
│   ├── ros2_msgs/       # 로봇과 AI BOX 사이 ROS2 메시지·토픽 형식
│   ├── devices/         # 장비 종류별로 주고받을 수 있는 메시지 목록
│   └── codegen/         # 위 형식을 읽어 Python·JavaScript 타입을 자동으로 만드는 도구 자리
│
├── frontend/            # 덕이(DEOKi) 앱 (React + Vite + Tailwind, 폰에 설치 가능한 웹앱 PWA)
│   ├── public/          # 아이콘, manifest, 웹 푸시용 서비스워커처럼 그대로 쓰는 파일
│   │   └── icons/       # 폰·컴퓨터에 설치했을 때 보이는 앱 아이콘
│   └── src/
│       ├── pages/       # 바로 아래 파일: 두 역할이 같이 쓰는 화면 (설정, 알림, 건강, 달력 등)
│       │   ├── auth/    # 로그인·회원가입·역할 선택 화면
│       │   ├── senior/  # 어르신(당사자)용 화면. "괜찮아요" 응답 버튼 등, 글씨 크고 단순하게
│       │   └── caregiver/        # 보호자·요양보호사용 화면
│       │       ├── alerts/       # 낙상 등 알림 목록·상세·처리 상태
│       │       ├── glucose/      # 혈당 기록·그래프·위급 기록
│       │       └── robot/        # 로봇 상태(배터리, 연결) 확인, 원격 제어(호출·정지)
│       ├── components/
│       │   ├── ui/      # 버튼, 입력칸 같은 공용 부품 (노인용 큰 글씨·큰 버튼)
│       │   ├── charts/  # 혈당 그래프 등 차트
│       │   └── device/  # 로봇 상태 배지·제어 버튼
│       ├── api/         # 서버(Django)에 요청 보내는 코드를 한곳에 모음
│       ├── hooks/       # 여러 화면에서 같이 쓰는 기능 (로그인 상태, 푸시 구독 등)
│       └── types/       # 데이터 형식 정의. contracts에서 자동 생성, 손으로 고치지 않음
│
├── backend/
│   ├── server/          # Django 메인 서버. 앱과 대화하는 쪽, DB(PostgreSQL) 관리
│   │   ├── config/      # Django 전체 설정 (settings, urls)
│   │   ├── apps/
│   │   │   ├── accounts/   # 회원, 로그인, 보호자 연결(6자리 코드), 내 정보(profile.py), 보호자가 돌보는 분 보기(care.py), 건강 정보, 알림 설정
│   │   │   │   └── tests/  # 가입·연결·내 정보·보호자 권한 자동 검사
│   │   │   ├── alerts/     # 알림 규칙(혈당 단계·응급·연결), 알림 저장·목록·확인 API, 웹 푸시 구독·발송(push.py)
│   │   │   │   ├── management/commands/  # run_jobs: worker 컨테이너가 1분마다 돌리는 일 (위급 푸시 다시 보내기, 센서 교체 알림)
│   │   │   │   └── tests/  # 알림 규칙·API·푸시 자동 검사
│   │   │   ├── commands/   # 앱에서 요청한 로봇 명령(소리·다시 연결)을 만들고 기록 (검증·전송은 안 함). migrations/에 표 기록
│   │   │   ├── devices/    # 로봇 등록·상태 조회 API, 덕이 일지(덕이가 한 일 문장 기록)
│   │   │   │   └── tests/  # 로봇·일지 자동 검사
│   │   │   ├── events/     # 이상징후 저장, 응급 119·덕이 자동 신고, 취소(보호자 대신 포함)·처리 완료, 119 문자(emergency.py)
│   │   │   │   └── tests/  # 응급 흐름·119 문자 자동 검사
│   │   │   ├── schedules/  # 일정(식사·복약·내원 등 할 일, 반복)과 날짜별 완료 표시
│   │   │   │   └── tests/  # 일정 표·API 자동 검사
│   │   │   └── glucose/    # 혈당 데이터 저장, 위험 구간 판단 후 알림 요청
│   │   │       ├── management/commands/  # 터미널에서 실행하는 명령 (sync_cgm: 연동된 측정기 혈당 받아오기, 서버에서 5분마다 자동 실행)
│   │   │       ├── migrations/  # DB 표를 만들고 바꾼 기록. Django가 자동 생성 (accounts에도 있음)
│   │   │       └── tests/  # 혈당 기능 자동 검사
│   │   ├── integrations/cgm/  # 측정기에서 혈당 받아오기. records.py = 덕이 공통 기록 형식 (측정기마다 이 형식으로 변환)
│   │   │   ├── dexcom_sandbox/  # 시연용: 덱스콤 샌드박스(가짜 환자 혈당 데이터) 연결(client.py)과 공통 형식으로 바꾸기(convert.py). tests/에 자동 검사
│   │   │   └── caresens_air/    # 실제용: 아이센스 케어센스 에어 연결. 형식 확인 전이라 README(만들 것 안내)만 있음
│   │   ├── integrations/sms/  # 문자 발송 서비스 연결. solapi.py = 솔라피로 문자 한 통 보내기(119 문자에 사용). tests/에 자동 검사
│   │   └── schemas/     # 서버용 데이터 형식. contracts에서 자동 생성
│   ├── gateway/tests/   # 게이트웨이 자동 검사 (command_guard가 contracts 스키마와 같은지, 잘못된 명령을 막는지)
│   └── gateway/app/     # FastAPI. AI BOX(로봇 쪽)와 대화하는 창구
│       ├── ws/          # AI BOX와 WebSocket 연결 유지·인증
│       ├── ingest/      # AI BOX가 보낸 사건·상태 받아서 검사 후 server로 전달
│       ├── safety/      # command_guard.py: 명령이 안전한지 검사 (모든 명령 필수 통과), 연결 끊김 감지
│       ├── commands/    # 검사 통과한 명령만 AI BOX로 전송
│       └── schemas/     # gateway용 데이터 형식. contracts에서 자동 생성
│
├── ai/
│   ├── vision/          # YOLO 낙상·이상자세 인식 (개발은 여기, 실행은 AI BOX)
│   │   ├── datasets/    # 데이터셋 목록표 README.md (출처, 구성, 라벨 수). 실제 데이터는 GitHub에 안 올림
│   │   ├── training/    # 학습 설정·코드
│   │   ├── models/      # 학습 결과 원본 (여러 버전 실험용, 가중치는 GitHub에 안 올림)
│   │   └── rules/       # "몇 초 쓰러져 있으면 낙상" 같은 판단 규칙
│   ├── glucose/         # 혈당 54 미만 / 70 미만+무응답 / 250 초과 지속 판단 규칙
│   ├── evals/           # 평가셋: 낙상 인식 정확도·오탐률 측정
│   ├── llm/             # LLM 호출 (1차 범위 밖, 추후)
│   ├── prompts/         # 프롬프트 템플릿 (1차 범위 밖, 추후: 말벗·리포트)
│   └── agents/          # LLM 에이전트 (1차 범위 밖, 추후)
│
├── physical/            # 로봇·AI BOX에서 실제로 돌아가는 프로그램과 하드웨어 자료
│   ├── devices/
│   │   ├── care-robot/           # 외부에서 제공받는 로봇 본체 (2족보행 오리 로봇)
│   │   │   ├── provided/         # 제공사 로봇 모델·SDK·문서 원본 (수정 금지)
│   │   │   ├── config/           # 관절·카메라·IMU 설정값
│   │   │   └── ros2_ws/src/      # 로봇 ROS2 패키지
│   │   │       ├── camera_pub/   # 카메라 영상을 AI BOX로 보냄
│   │   │       ├── locomotion/   # 집 안 평지 걷기·이동 (계단 제외)
│   │   │       ├── safety_stop/  # 비상 정지, AI BOX 끊기면 제자리 정지 (최종 권한)
│   │   │       └── voice_io/     # 스피커로 말하기, 마이크로 듣기
│   │   ├── npu-aibox/            # NPU AI BOX (RK3588 + DEEPX DX-M1). 집 안 AI 처리 장치
│   │   │   ├── config/           # 기기 ID, 서버 주소, 인증키 이름
│   │   │   ├── launch/           # AI BOX 프로그램을 한 번에 켜는 실행 설정
│   │   │   ├── models/           # 배포용 모델 1개 + MODEL_SOURCE.md(어느 학습 결과에서 왔는지 기록)
│   │   │   └── ros2_ws/src/      # AI BOX ROS2 패키지
│   │   │       ├── fall_detection/     # YOLO로 낙상 인식 (영상은 여기서만 처리)
│   │   │       ├── response_check/     # "괜찮으세요?" 물어보고 응답 확인
│   │   │       ├── safety_supervisor/  # 서버 명령 재검사, 통신 끊김 시 로봇을 안전 상태로
│   │   │       └── server_link/        # 서버(gateway)와 WebSocket 연결 (사건만 보냄)
│   │   └── _template/            # 새 장비 추가할 때 복사하는 빈 틀
│   ├── drivers/         # 센서·모터 저수준 제어 코드 자리 (제공 SDK 감싸기)
│   ├── mock/            # 가짜 로봇·가짜 AI BOX. 실기기 없이 서버 테스트
│   ├── simulator/mujoco/  # MuJoCo 가상 집 안에서 로봇 동작·낙상 시나리오 테스트
│   └── hardware/
│       ├── exterior/    # 로봇 외형 디자인 파일
│       ├── specs/       # 로봇·AI BOX 사양서
│       └── wiring/      # 로봇↔AI BOX 연결도·배선도
│
├── infra/               # 앱을 인터넷 서버(AWS Lightsail 서울)에 올리는 파일. 켜는 구성(compose.yaml), HTTPS 문지기(Caddyfile), 설치·업데이트·백업 스크립트
│
├── tests/
│   ├── unit/            # 함수 하나 단위 검사 (혈당 판단, 낙상 규칙 등)
│   ├── integration/     # 여러 부분을 합쳐서 검사 (server + gateway + DB)
│   ├── contract/        # 주고받는 데이터가 약속(contracts)대로인지 검사
│   ├── device_unit/     # 로봇·AI BOX ROS2 프로그램 단위 검사
│   ├── sil/             # mock·MuJoCo로 전체 흐름 검사 (실기기 없이)
│   └── safety/          # 비상정지·명령 검사·끊김 시 정지가 제대로 되는지 검사
│
└── docs/
    ├── ARCHITECTURE.md  # 전체 구조, 데이터 흐름, 역할 분담, 관리 규칙
    ├── FOLDER_STRUCTURE.md  # 이 문서. 폴더별 자세한 설명
    ├── PRD.md           # 기능 요구사항
    ├── SAFETY.md        # 안전 수칙, 실기기 점검 체크리스트
    ├── PROTOCOL.md      # 통신 방식 명세 (ROS2, WebSocket, HTTPS)
    ├── HARDWARE.md      # 하드웨어 구성
    ├── HARNESS.md       # Claude Code 잠금장치 설명·점검표
    ├── GIT_WORKFLOW.md  # 브랜치·커밋·PR 규칙
    ├── PROGRESS.md      # 진행 기록
    └── decisions/       # 중요한 결정과 이유 기록
```

## 나중에 추가 예정 (지금은 없음)
목록과 이유는 `docs/ARCHITECTURE.md` "나중에 추가 예정" 한 곳에만 적어요.
