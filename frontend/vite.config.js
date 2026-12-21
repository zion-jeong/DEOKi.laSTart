import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// 개발할 때 /api 요청을 Django로 넘긴다. changeOrigin을 켜면 CSRF 검사에서 거절된다.
const localProxy = { "/api": { target: "http://127.0.0.1:8000", changeOrigin: false } };

// `npm run dev:server`: 배포 서버의 실제 데이터로 개발한다.
// 서버는 deoki.kr에서 온 요청만 받으므로 주소와 출처(Origin·Referer)를 deoki.kr로 바꿔 보낸다.
const REMOTE = "https://deoki.kr";
const remoteProxy = {
  "/api": { target: REMOTE, changeOrigin: true, headers: { Origin: REMOTE, Referer: `${REMOTE}/` } },
};

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true, proxy: mode === "server" ? remoteProxy : localProxy },
  preview: { port: 4173, strictPort: true, proxy: localProxy },
}));
