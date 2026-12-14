# GIT_WORKFLOW

GitHub 브랜치 전략. 저장소: `zion-jeong/JINDOL.LASTART`. infra/는 MVP 이후라 제외.

## 목차
1. 브랜치 구조
2. 브랜치 이름 규칙
3. 여러 영역에 걸친 작업
4. 작업 흐름 예시
5. 커밋 규칙
6. 안전 검토 필수 경로
7. AI 에이전트 규칙
8. GitHub 설정 체크리스트

## 1. 브랜치 구조
```
main                         # 배포용 최종본. PR로만 병합
└─ develop                   # 개발 통합
   ├─ part/frontend          # frontend/
   ├─ part/backend           # backend/server(Django), backend/gateway(FastAPI)
   ├─ part/ai                # ai/
   ├─ part/physical          # physical/ (로봇·AI BOX ROS2, MuJoCo)
   │    └─ 작업 브랜치        # feature/login-page, fix/fall-alert-delay 등
   └─ 공통 작업 브랜치        # contract/, docs/, chore/, 여러 파트용 test/
```

| 브랜치 | 역할 | 분기 위치 | 병합 대상 |
|---|---|---|---|
| `main` | 배포용 최종본. 직접 push 금지 | - | - |
| `develop` | 개발 통합 | main | main |
| `part/frontend` | 앱 화면 작업 통합 | develop | develop |
| `part/backend` | server·gateway 작업 통합 | develop | develop |
| `part/ai` | YOLO 학습·판정 규칙·평가 통합 | develop | develop |
| `part/physical` | 로봇·AI BOX ROS2, mock, MuJoCo 통합 | develop | develop |
| 작업 브랜치 | 기능 하나, 버그 하나 단위 작업 | 해당 파트 브랜치 | 해당 파트 브랜치 |
| 공통 작업 브랜치 | 여러 파트에 걸친 작업 (3번 참고) | develop | develop |

병합 흐름: 작업 브랜치 → 파트 브랜치 → develop → main

## 2. 브랜치 이름 규칙
- 형식: `종류/작업내용` (소문자, 하이픈)
- 파트 브랜치만 `part/영역`

| 종류 | 쓰는 경우 | 예시 |
|---|---|---|
| `feature/` | 새 기능 | `feature/login-page`, `feature/fall-alert-push` |
| `fix/` | 버그 수정 | `fix/login-error`, `fix/fall-alert-delay` |
| `refactor/` | 동작 그대로, 구조만 개선 | `refactor/alert-service` |
| `test/` | 테스트 추가·수정 | `test/glucose-threshold` |
| `docs/` | 문서 | `docs/protocol-websocket` |
| `chore/` | 설정·하네스·빌드 | `chore/harness-settings` |
| `design/` | UI 디자인·스타일 | `design/senior-home-layout` |
| `contract/` | contracts 스키마 변경 | `contract/fall-event-timestamp` |
| `safety/` | 안전 로직 변경 | `safety/command-guard-limits` |

## 3. 여러 영역에 걸친 작업
| 대상 | 브랜치 종류 | 분기 위치 | 병합 대상 | 비고 |
|---|---|---|---|---|
| `contracts/` | `contract/` | develop | develop | 생성 타입(server·gateway·frontend)과 physical 코드도 같은 브랜치에서 수정. 병합 후 각 파트 브랜치는 develop을 받아 맞춤 |
| `tests/` (한 파트 전용) | `test/` | 해당 파트 브랜치 | 해당 파트 브랜치 | |
| `tests/` (contract·sil·safety 등 여러 파트) | `test/` | develop | develop | |
| `docs/` | `docs/` | develop | develop | |
| 하네스 (`.agents`, `.claude`, `AGENTS.md`, `CLAUDE.md`) | `chore/` | develop | develop | 안전 검토 필수 |
| 안전 로직 (6번 경로) | `safety/` | 해당 파트 브랜치 또는 develop | 분기한 곳 | 안전 검토 필수 |

## 4. 작업 흐름 예시
아래 명령은 예시예요. AI는 작업 브랜치 push까지만 하고, PR 병합과 `main`·`develop` push는 사람이 해요.

### 파트 작업 (예: frontend 로그인 화면)
```bash
git switch part/frontend
git pull origin part/frontend
git switch -c feature/login-page
# 작업 후
git add frontend/
git commit -m "feat(frontend): 로그인 화면 추가"
git push -u origin feature/login-page
# GitHub에서 PR: feature/login-page → part/frontend
```

### 파트 브랜치를 develop에 합치기
```bash
# GitHub에서 PR: part/frontend → develop
# 병합 후 다른 파트 브랜치는 develop을 받아 최신화
git switch part/backend
git pull origin develop
```

### contracts 변경 (예: 낙상 이벤트에 발생 시각 추가)
```bash
git switch develop
git pull origin develop
git switch -c contract/fall-event-timestamp
# contracts/ 수정 → codegen으로 타입 재생성 → physical 코드 수정
git commit -m "contract: 낙상 이벤트에 발생 시각 추가"
git push -u origin contract/fall-event-timestamp
# GitHub에서 PR: contract/fall-event-timestamp → develop (안전 검토 필수)
```

### 배포 (develop → main)
```bash
# GitHub에서 PR: develop → main
```

## 5. 커밋 규칙
Conventional Commits 형식: `타입(범위): 내용`. 범위는 선택이에요 (frontend, server, gateway, ai, physical 등).

| 타입 | 쓰는 경우 |
|---|---|
| `feat` | 새 기능 |
| `fix` | 버그 수정 |
| `docs` | 문서 |
| `style` | 코드 모양만 변경 (동작 그대로) |
| `refactor` | 구조 개선 (동작 그대로) |
| `test` | 테스트 |
| `chore` | 설정·빌드·하네스 |
| `design` | UI 디자인 |
| `contract` | (프로젝트 전용) contracts 스키마 변경 |
| `safety` | (프로젝트 전용) 안전 로직 변경 (command_guard, safety_supervisor, safety_stop 등) |

`firmware` 타입은 쓰지 않아요. 우리 프로젝트에는 펌웨어가 없어요 (로봇 SW는 ROS2 Python).

### 커밋 메모 쓰는 법 (단순하지만 자세하게)
양식은 저장소 루트의 `.gitmessage`에 있어요. 한 번만 아래를 실행하면 `git commit`(메시지 없이) 할 때 편집기에 양식이 떠요.
```bash
git config commit.template .gitmessage
```

```
feat(frontend): 보호자 알림 목록 화면 추가

무엇을:
- frontend/src/pages/caregiver/alerts/ 알림 목록 화면 추가
- 알림 API 호출 훅 useAlerts 추가
왜: 보호자가 낙상·혈당 알림을 한눈에 보도록
확인: npm run lint, npm run build 통과
영향: 없음
남은 일: 알림 읽음 처리
```
- 제목 한 줄은 50자 안쪽, 마침표 없이
- 본문은 해당되는 항목만 쓰고, 각 항목은 한두 줄
- "확인"과 "영향"은 없어도 "없음"이라고 적어요

### 푸시 메모 쓰는 법
푸시 자체에는 메시지가 없어서, 푸시 기록은 PR 본문에 남겨요.
- 푸시한 뒤 GitHub에서 PR을 열면 `.github/pull_request_template.md` 양식이 자동으로 떠요
- 양식의 "작업 내용·변경 사항·확인 사항·안전 체크"를 채워요
- 같은 브랜치에 추가로 푸시하면 PR에 댓글로 "추가 푸시: 무엇을, 왜" 한두 줄 남겨요

## 6. 안전 검토 필수 경로
아래 경로를 바꾸는 PR은 안전 검토 승인 없이 병합하지 않아요.
- `physical/`
- `contracts/`
- `backend/server/apps/commands/`
- `backend/gateway/app/commands/`
- `backend/gateway/app/safety/`
- `.claude/settings.json`

검토 항목: 실기기 영향, ROS2·WebSocket 명령 영향, command_guard 우회 여부, 통신 끊김 시 정지 동작

## 7. AI 에이전트 규칙
- AI는 `main`, `develop`에 직접 커밋·push하지 않고 작업 브랜치에서만 작업
- AI는 작업 브랜치를 push할 수 있음 (`git push -u origin 브랜치이름`처럼 브랜치 이름을 꼭 적어서)
- AI는 force push, 브랜치 삭제 push, `main`·`develop`으로 push 금지 (`.claude/settings.json`에서 막아 둠)
- `main`·`develop`으로의 merge와 push는 사람이 직접 함
- 커밋 메모와 푸시 메모(PR 본문)는 5번 양식대로 씀

## 8. GitHub 설정 체크리스트
저장소 관리자가 GitHub에서 직접 해요. 메뉴 이름은 GitHub 공식 문서 기준이에요.

> 비공개(private) 저장소는 GitHub Free 플랜에서 브랜치 보호를 쓸 수 없어요. Pro, Team, Enterprise 플랜이 필요해요. 공개 저장소는 Free 플랜에서도 쓸 수 있어요.

- [ ] `develop` 브랜치 만들고 **Settings → General → Default branch**를 `develop`으로 설정 (선택)
- [ ] **Settings → Branches → Add classic branch protection rule**에서 `main` 규칙 만들기
  - [ ] **Require a pull request before merging** 켜기
  - [ ] **Require approvals** 켜고 승인 수 1명 이상
  - [ ] **Do not allow bypassing the above settings** 켜기 (관리자도 직접 push 못 하게)
  - [ ] **Allow force pushes** 끄기, **Allow deletions** 끄기
- [ ] `develop`도 같은 규칙으로 만들기
- [ ] `part/*`는 필요하면 PR 필수만 켜기
- [ ] 팀원을 **Settings → Collaborators**에 추가
- [ ] **Restrict who can push to matching branches**는 조직 저장소에서만 쓸 수 있어요. 개인 저장소는 위 PR 필수 규칙으로 직접 push를 막아요.
