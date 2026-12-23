// [백엔드 임시 화면] 12-22 백엔드가 생성한 임시 화면이에요. 기능 확인용이라 디자인은 프론트엔드에서 확인 · 수정해 주세요. (코드 10자리 문구, 승인 대기 상태 추가)
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

import Button from "../../components/ui/Button.jsx";
import { useAuth } from "../../hooks/useAuth.js";

/*
 * 보호자 홈 (Figma: GRD_메인 71:410)
 * 연결 전이면 '연결 전 보호자 메인' (Figma에 아직 없는 화면이라 간단한 안내로 대신해요)
 * 연결된 어르신의 혈당 · 알림 · 일정은 서버 API가 생기면 채워요.
 */
export default function CaregiverHome() {
  const { user, refresh } = useAuth();
  const navigate = useNavigate();
  const senior = user.linked_senior;

  // 사용자가 그사이 승인했을 수 있어 들어올 때마다 연결 상태를 새로 받아요
  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <main className="flex flex-col gap-lg p-lg">
      {senior ? (
        <section className="flex flex-col gap-sm rounded-2xl bg-subtle p-xl">
          <h2 className="text-title2 font-bold">{senior.name}님과 연결됐어요</h2>
          <p className="text-muted">혈당 · 알림 · 오늘 일정 화면을 준비하고 있어요.</p>
        </section>
      ) : user.waiting_count > 0 ? (
        <>
          <section className="flex flex-col gap-sm rounded-2xl bg-subtle p-xl">
            <h2 className="text-title2 font-bold">사용자의 승인을 기다리고 있어요</h2>
            <p className="text-muted">사용자가 앱에서 승인하면 혈당과 알림을 함께 볼 수 있어요.</p>
          </section>
          <Button variant="secondary" onClick={() => navigate("/g/settings/link")}>
            요청 확인하기
          </Button>
        </>
      ) : (
        <>
          <section className="flex flex-col gap-sm rounded-2xl bg-subtle p-xl">
            <h2 className="text-title2 font-bold">아직 사용자와 연결되지 않았어요</h2>
            <p className="text-muted">사용자 이름과 사용자 앱에 나온 숫자 10자리를 입력해 연결을 요청해요.</p>
          </section>
          <Button onClick={() => navigate("/link")}>사용자 연결하기</Button>
        </>
      )}
    </main>
  );
}
