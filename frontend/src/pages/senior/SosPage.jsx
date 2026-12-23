// [백엔드 임시 화면] 12-23 백엔드가 고친 화면이에요 (SOS 실제 전송 · 보호자 수 안내 · SOS 취소 추가). 프론트엔드에서 확인해 주세요.
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

import { cancelSos, sendSos } from "../../api/alerts.js";
import Button from "../../components/ui/Button.jsx";
import Notice from "../../components/ui/Notice.jsx";

/*
 * Figma: USR_SOS 버튼 화면 (31:169) / USR_SOS 진행 중 (31:186)
 * 탭바 SOS를 3초 길게 누르면 이 화면이 서버로 보내요 → 승인된 보호자 모두에게 알림이 저장돼요.
 * 휴대폰 알림창 푸시는 다음 단계(웹 푸시)에서 붙어요. 지금은 보호자 앱 알림 목록에 보여요.
 */
export default function SosPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const eventId = params.get("event");
  const guardianCount = location.state?.guardians;
  const [status, setStatus] = useState(location.state?.send ? "sending" : "idle");
  const [error, setError] = useState("");
  const handled = useRef(null);

  const send = async () => {
    setStatus("sending");
    setError("");
    try {
      const data = await sendSos();
      // 새로고침해도 다시 보내지 않도록 주소를 바꿔 둬요
      navigate(`/sos?event=${data.event_id}`, { replace: true, state: { guardians: data.guardian_count } });
      setStatus("sent");
    } catch (failure) {
      setError(failure.message);
      setStatus("failed");
    }
  };

  // 길게 누를 때마다 한 번만 보내요 (SOS 화면에 있을 때 다시 눌러도 새로 보내요)
  useEffect(() => {
    if (location.state?.send && handled.current !== location.key) {
      handled.current = location.key;
      send();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);

  const cancel = async () => {
    setStatus("canceling");
    setError("");
    try {
      await cancelSos(eventId);
      setStatus("canceled");
    } catch (failure) {
      setError(failure.message);
      setStatus("sent");
    }
  };

  if (status === "sending") return <Center title="SOS를 보내는 중이에요" />;

  if (status === "failed") {
    return (
      <Center title="SOS를 보내지 못했어요">
        <Notice>{error}</Notice>
        <Button variant="danger" onClick={send}>
          다시 보내기
        </Button>
      </Center>
    );
  }

  if (status === "canceled") {
    return <Center title="SOS를 취소했어요" desc="보호자에게 취소했다고 알렸어요" />;
  }

  if (eventId) {
    return (
      <Center
        badge
        title="SOS를 보냈어요"
        desc={
          guardianCount === undefined
            ? "보호자 앱 알림에서 볼 수 있어요"
            : guardianCount > 0
              ? `보호자 ${guardianCount}명에게 알렸어요`
              : "연결된 보호자가 없어요. 설정 > 보호자 연결관리에서 보호자를 연결해 주세요"
        }
      >
        {error && <Notice>{error}</Notice>}
        <Button variant="cancel" disabled={status === "canceling"} onClick={cancel}>
          {status === "canceling" ? "취소하는 중" : "SOS 취소"}
        </Button>
      </Center>
    );
  }

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-lg px-2xl py-3xl text-center">
      <span className="flex size-[180px] items-center justify-center rounded-full bg-sos text-[40px] font-bold text-white shadow-[0_8px_24px_#db26264d]">
        SOS
      </span>
      <p className="text-title2 font-bold text-ink">아래 SOS 버튼을 3초 동안 누르세요</p>
      <p className="text-body text-muted">누르는 동안 테두리가 노랗게 차올라요</p>
    </main>
  );
}

function Center({ badge = false, title, desc, children }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-lg px-2xl py-3xl text-center">
      {badge && (
        <span className="flex size-[120px] items-center justify-center rounded-full bg-sos text-title1 font-bold text-white">
          SOS
        </span>
      )}
      <p className="text-title1 font-bold text-ink">{title}</p>
      {desc && <p className="text-body text-muted">{desc}</p>}
      {children && <div className="flex w-full flex-col gap-md">{children}</div>}
    </main>
  );
}
