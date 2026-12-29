import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "./App.jsx";
import { startAutoUpdate } from "./autoUpdate.js";
import { AuthProvider } from "./hooks/useAuth.js";
import "./index.css";

const root = createRoot(document.getElementById("root"));

if (import.meta.env.MODE === "preview") {
  // 확인용 빌드: 서버 없이 예시 데이터로 열어요 (src/PreviewApp.jsx)
  import("./PreviewApp.jsx").then(({ default: PreviewApp }) => root.render(<PreviewApp />));
} else {
  root.render(
    <StrictMode>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </StrictMode>,
  );

  // 개발 중에는 화면 갱신을 방해하지 않도록 켜지 않는다.
  if (import.meta.env.PROD) {
    startAutoUpdate();
    navigator.serviceWorker?.register("/sw.js").catch((error) => {
      console.warn("서비스워커를 등록하지 못했습니다.", error);
    });
  }
}
