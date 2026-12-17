# infra AGENTS.md

인터넷 서버(AWS Lightsail 서울) 배포 구성. 전체 규칙은 루트 AGENTS.md, 사용법은 README.md.

## 수정 규칙
- 밖으로 여는 포트는 `web`의 80, 443뿐. `db`와 `server`에 `ports`를 추가하지 않음
- 비밀값은 배포 서버의 `infra/.env`에만 둠. `.env.example`에는 키 이름만
- `server`의 gunicorn 프로세스는 1개 유지. 로그인 시도 횟수를 프로세스 메모리에 세기 때문. 늘리려면 공용 캐시를 먼저 추가
- `index.html`과 `sw.js`는 `Cache-Control: no-cache` 유지. 바꾸면 앱 자동 업데이트가 멈춤
- 서버 접속, 배포, DB 복원은 사람이 직접 실행
