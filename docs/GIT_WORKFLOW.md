# GIT_WORKFLOW

GitHub 브랜치 전략. 저장소: `zion-jeong/DEOKi.laSTart`.

## 목차
1. 브랜치 구조
2. 브랜치 이름 규칙
3. 여러 영역에 걸친 작업
4. 작업 흐름 예시
5. 커밋 규칙
6. 안전 검토 필수 경로
7. AI 에이전트 규칙
8. GitHub 설정 체크리스트
9. 버전 관리

## 1. 브랜치 구조
3단계: 작업 브랜치 → develop → main

```
main                         # ③ 최종본 (시연·배포용). 관리자 승인 PR로만 병합
└─ develop                   # ② 통합 (앱·서버·AI·로봇을 합쳐 같이 돌려 보는 곳)
   └─ 작업 브랜치             # ① feature/login-page, fix/fall-alert-delay, contract/... 등
```

| 단계 | 브랜치 | 역할 | 분기 위치 | 병합 대상 | 병합하는 사람 |
|---|---|---|---|---|---|
| ① | 작업 브랜치 | 기능 하나, 버그 하나 단위 작업. 본인이 돌려 보고 확인 | develop | develop | 작성자 본인 (사람·AI) |
| ② | `develop` | 모든 작업을 합쳐 서로 잘 통하는지 확인 | main | main | 관리자 |
| ③ | `main` | 확실히 검증된 최종본. 직접 push 금지 | - | - | - |

- 작업 브랜치 → develop: 작성자가 확인 후 직접 병합해요 (PR 또는 push). AI도 할 수 있어요. 단, 6번 안전 검토 필수 경로를 바꿨다면 관리자 승인 후 병합해요.
- develop → main: 누구나 PR을 만들 수 있지만, **승인과 병합은 관리자(저장소 주인)만** 해요.

## 2. 브랜치 이름 규칙
- 형식: `종류/작업내용` (소문자, 하이픈)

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
모든 작업 브랜치는 develop에서 만들고 develop으로 합쳐요. 아래는 따로 주의할 작업이에요.

| 대상 | 브랜치 종류 | 비고 |
|---|---|---|
| `contracts/` | `contract/` | 생성 타입(server·gateway·frontend)과 physical 코드도 같은 브랜치에서 수정. 안전 검토 필수 |
| `tests/` | `test/` | |
| `docs/` | `docs/` | |
| 하네스 (`.agents`, `.claude`, `AGENTS.md`, `CLAUDE.md`) | `chore/` | 안전 검토 필수 |
| 안전 로직 (6번 경로) | `safety/` | 안전 검토 필수 |

## 4. 작업 흐름 예시
아래 명령은 예시예요. AI는 작업 브랜치와 `develop`까지 push·병합할 수 있고, `main` 병합은 관리자만 해요.

### 일반 작업 (예: frontend 로그인 화면)
```bash
git switch develop
git pull origin develop
git switch -c feature/login-page
# 작업 후, 직접 돌려 보고 확인
git add frontend/
git commit -m "feat(frontend): 로그인 화면 추가"
git push -u origin feature/login-page
# GitHub에서 PR: feature/login-page → develop
# 확인 후 작성자가 Merge
```

### 다른 사람 작업을 내 브랜치에 받기
```bash
git switch feature/login-page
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

### 최종본 올리기 (develop → main)
```bash
# develop에서 전체가 잘 돌아가는지 확인한 뒤
# 버전 올리기 커밋 (9번): package.json 버전 + CHANGELOG.md
# GitHub에서 PR: develop → main
# 관리자가 확인하고 승인·Merge (관리자만 할 수 있음)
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
- AI는 작업 브랜치에서 작업하고, 작업 브랜치와 `develop`에 push·병합할 수 있음 (`git push -u origin 브랜치이름`처럼 브랜치 이름을 꼭 적어서)
- 6번 안전 검토 필수 경로를 바꾼 작업은 사람 승인 후 `develop`에 병합
- AI는 `main`에 커밋·push·병합 금지, force push·브랜치 삭제 push 금지 (`.claude/settings.json`에서 막아 둠)
- `main` 병합은 관리자가 PR을 승인해 직접 함
- 커밋 메모는 5번 양식대로 씀

## 8. GitHub 설정 체크리스트
저장소 관리자가 GitHub에서 직접 해요. 메뉴 이름은 GitHub 공식 문서 기준이에요.

> 비공개(private) 저장소는 GitHub Free 플랜에서 브랜치 보호를 쓸 수 없어요. Pro, Team, Enterprise 플랜이 필요해요. 공개 저장소는 Free 플랜에서도 쓸 수 있어요.

- [ ] `main` 브랜치 만들기
- [ ] `main`에서 `develop` 브랜치 만들기
- [ ] **Settings → General → Default branch**를 `develop`으로 설정 (팀원이 clone하면 바로 develop에서 시작)
- [x] `.github/CODEOWNERS`에 `* @zion-jeong`을 넣어 main에 들어가는 모든 파일의 승인자를 관리자로 지정
- [ ] **Settings → Branches → Add classic branch protection rule**에서 `main` 규칙 만들기
  - [ ] **Require a pull request before merging** 켜기
  - [ ] **Require approvals** 켜고 승인 수 1
  - [ ] **Require review from Code Owners** 켜기 (관리자 승인만 인정)
  - [ ] **Do not allow bypassing the above settings**는 끄기 (관리자가 자기 PR도 병합할 수 있게)
  - [ ] **Allow force pushes** 끄기, **Allow deletions** 끄기
  - [ ] **Require status checks to pass before merging** 켜고 `check`(version-check) 선택 (버전 안 올린 PR 병합 막기, 9번)
- [ ] `develop` 규칙 만들기
  - [ ] **Allow force pushes** 끄기, **Allow deletions** 끄기 (PR 필수는 켜지 않음. 작성자·AI가 확인 후 바로 push할 수 있게)
- [ ] 팀원을 **Settings → Collaborators**에 추가
- [ ] **Restrict who can push to matching branches**는 조직 저장소에서만 쓸 수 있어요. 개인 저장소는 위 PR 필수 규칙으로 직접 push를 막아요.

## 9. 버전 관리
main에 배포할 때마다 버전을 하나 올려요. 배포된 앱의 설정 화면 "앱 버전"에 이 번호가 보여요.

### 번호 붙이는 법 (`주.부.수`, 예: 0.2.1)
- 새 기능이 있으면 가운데 숫자: 0.1.0 → 0.2.0
- 버그·문구·문서 수정만 있으면 끝 숫자: 0.2.0 → 0.2.1
- 정식 출시 전까지는 0.x. 1.0.0은 팀이 정해요
- 기준 파일은 `frontend/package.json`의 `version` 하나뿐이에요. 앱 화면도 이 값을 읽어요

### 배포 순서
1. develop에서 버전 올리기 커밋을 만들어요
   ```bash
   cd frontend && npm version minor --no-git-tag-version   # 수정만 있으면 patch
   ```
   `CHANGELOG.md`의 "아직 배포 안 됨" 내용을 `## v0.2.0 (날짜)` 항목으로 옮겨요. 커밋 메모: `chore(release): v0.2.0`
2. GitHub에서 PR: develop → main. `version-check` 검사가 버전과 CHANGELOG를 확인해요 (실패하면 ❌)
3. 관리자가 병합하면 `release` 작업이 `v0.2.0` 태그와 GitHub Release를 자동으로 만들어요
4. 배포 서버에 main을 반영해요 (infra/README.md)

검사·자동 태그 설정: `.github/workflows/version-check.yml`, `.github/workflows/release.yml`
