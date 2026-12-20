import { useNavigate } from "react-router-dom";

import Button from "../../components/ui/Button.jsx";
import { useAuth } from "../../hooks/useAuth.js";

/*
 * 보호자 홈 (Figma: GRD_메인 71:410)
 * 연결 전이면 '연결 전 보호자 메인' (Figma에 아직 없는 화면이라 간단한 안내로 대신해요)
 * 연결된 어르신의 혈당 · 알림 · 일정은 서버 API가 생기면 채워요.
 */
export default function CaregiverHome() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const senior = user.linked_senior;

  return (
    <main className="flex flex-col gap-lg p-lg">
      {senior ? (
        <section className="flex flex-col gap-sm rounded-2xl bg-subtle p-xl">
          <h2 className="text-title2 font-bold">{senior.name}님과 연결됐어요</h2>
          <p className="text-muted">혈당 · 알림 · 오늘 일정 화면을 준비하고 있어요.</p>
        </section>
      ) : (
        <>
          <section className="flex flex-col gap-sm rounded-2xl bg-subtle p-xl">
            <h2 className="text-title2 font-bold">아직 사용자와 연결되지 않았어요</h2>
            <p className="text-muted">사용자 앱에 나온 숫자 6자리를 입력하면 혈당과 알림을 함께 볼 수 있어요.</p>
          </section>
          <Button onClick={() => navigate("/link")}>사용자 연결하기</Button>
        </>
      )}
    </main>
  );
}
