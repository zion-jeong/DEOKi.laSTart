# frontend
진돌이·진순이 앱. React(JavaScript) + Vite + Tailwind CSS 반응형 웹앱(PWA).
로그인 역할별 화면: 당사자 / 보호자·요양보호사 (알림 내역, 로봇 상태 확인·원격 제어, 혈당 추이).

## 실행 (개발)
사전 준비: Node.js 24, Django 서버 실행 중(backend/README.md)

```powershell
cd frontend
npm install
npm run dev
```
`http://localhost:5173` 접속. `/api` 요청은 Vite가 Django(`127.0.0.1:8000`)로 넘김.

검사·빌드: `npm run lint`, `npm run build` (결과물은 `dist/`). PWA 설치와 자동 업데이트는 빌드한 앱에서만 동작하며 `npm run preview`(`http://localhost:4173`)로 확인.

## 지금 있는 것
앱이 동작하는지 확인하는 기본 뼈대. 화면 구성과 디자인은 자유롭게 바꿔도 됨.

| 위치 | 역할 |
|---|---|
| `src/App.jsx` | 로그인 상태와 역할에 따라 보여줄 화면 선택 |
| `src/api/` | 서버 요청 (CSRF 처리 포함) |
| `src/hooks/` | 로그인 상태, 혈당 불러오기 |
| `src/pages/` | 로그인, 당사자(혈당), 보호자(준비 중) 화면 |
| `src/autoUpdate.js` | 새 버전이 올라오면 앱을 자동으로 바꿈 |
| `public/manifest.webmanifest`, `public/icons/` | 설치할 때 쓰는 앱 이름과 아이콘 |
| `public/sw.js` | 인터넷이 끊겼을 때 안내 화면 표시 |

## 바꿀 때 지킬 것
- **반응형:** 기본은 폰, `md:`(768px 이상)는 태블릿, `lg:`(1024px 이상)는 데스크톱
- **자동 업데이트:** 앱으로 돌아올 때와 30분마다 확인. 글자를 입력하는 중에는 미룸. 배포 서버는 `index.html`과 `sw.js`를 `Cache-Control: no-cache`로 내보내야 함
- **개인정보:** 혈당 등 API 응답을 서비스워커 캐시나 `localStorage`에 저장하지 않음
