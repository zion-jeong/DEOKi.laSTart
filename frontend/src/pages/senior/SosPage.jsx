import { useSearchParams } from "react-router-dom";

/*
 * Figma: USR_SOS 버튼 화면 (31:169) / USR_SOS 진행 중 (31:186)
 * 지금은 탭바 SOS 버튼 동작을 확인하는 자리예요. 실제 전송은 서버(Django 알림 발송)가 생기면 연결해요.
 */
export default function SosPage() {
  const [params] = useSearchParams();
  const sent = params.get("sent") === "1";

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-lg px-2xl py-3xl text-center">
      {sent ? (
        <>
          <span className="flex size-[120px] items-center justify-center rounded-full bg-sos text-title1 font-bold text-white">
            SOS
          </span>
          <p className="text-title1 font-bold text-ink">보호자에게 알렸어요</p>
          <p className="text-body text-muted">
            보호자가 곧 확인할 거예요 (지금은 화면만 있고 실제 전송은 서버 연결 후)
          </p>
        </>
      ) : (
        <>
          <span className="flex size-[180px] items-center justify-center rounded-full bg-sos text-[40px] font-bold text-white shadow-[0_8px_24px_#db26264d]">
            SOS
          </span>
          <p className="text-title2 font-bold text-ink">아래 SOS 버튼을 3초 동안 누르세요</p>
          <p className="text-body text-muted">누르는 동안 테두리가 노랗게 차올라요</p>
        </>
      )}
    </main>
  );
}
