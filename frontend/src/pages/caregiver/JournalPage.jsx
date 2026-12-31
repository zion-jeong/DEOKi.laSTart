import { Check, Droplet, TriangleAlert } from "lucide-react";
import { useCallback, useState } from "react";

import { fetchJournal } from "../../api/care.js";
import { formatTime } from "../../components/charts/format.js";
import Button from "../../components/ui/Button.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { Page } from "../../components/ui/Screen.jsx";
import { LoadState, NotReady } from "../../components/ui/States.jsx";
import { useSubject } from "../../hooks/useCare.js";
import { useLoad } from "../../hooks/useLoad.js";
import { dayName } from "../dayName.js";
import { dateKeyOf } from "../senior/dailyReport.js";

const ICON = { glucose: Droplet, missed: TriangleAlert }; // 나머지는 체크

/* 돌봄 > 덕이 일지 (Figma 02 A′). 덕이가 한 일을 날짜별로 보여줘요. 일반 보호자도 읽을 수 있어요 */
export default function JournalPage() {
  const { senior, linkId } = useSubject();
  const state = useLoad(useCallback(() => fetchJournal(linkId), [linkId]));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const more = async () => {
    setBusy(true);
    setError("");
    try {
      const next = await fetchJournal(linkId, state.data.next_cursor);
      state.setData({ ...next, items: [...state.data.items, ...next.items] });
    } catch (failure) {
      setError(failure.message);
    }
    setBusy(false);
  };

  return (
    <Page title={`${senior.name}님 덕이 일지`} back className="px-0! pt-0!" gap="gap-0">
      <LoadState
        state={state}
        notReady={
          <div className="p-lg">
            <NotReady title="덕이 일지는 준비 중이에요" />
          </div>
        }
      >
        {({ items, next_cursor: cursor }) => {
          if (items.length === 0) return <p className="py-[64px] text-center text-body text-muted">아직 덕이가 남긴 일지가 없어요</p>;
          const days = [...new Set(items.map((item) => dateKeyOf(item.at)))];
          return (
            <>
              {days.map((day) => (
                <section key={day}>
                  <h2 className="px-lg pt-lg pb-xs text-body font-medium text-muted">{dayName(day)}</h2>
                  <ul>
                    {items
                      .filter((item) => dateKeyOf(item.at) === day)
                      .map((item) => {
                        const Icon = ICON[item.kind] ?? Check;
                        return (
                          <li key={item.log_id} className="flex min-h-[79px] items-center gap-md border-b border-line px-lg py-md">
                            <span className="flex size-[40px] shrink-0 items-center justify-center rounded-full bg-fill text-muted">
                              <Icon size={24} aria-hidden />
                            </span>
                            <span className="flex min-w-0 flex-col">
                              <span className="text-body text-ink">{item.text}</span>
                              <span className="text-body text-muted">{formatTime(item.at)}</span>
                            </span>
                          </li>
                        );
                      })}
                  </ul>
                </section>
              ))}
              {(error || cursor) && (
                <div className="flex flex-col gap-md p-lg">
                  {error && <Notice>{error}</Notice>}
                  {cursor && (
                    <Button variant="secondary" size="md" disabled={busy} onClick={more}>
                      {busy ? "불러오는 중" : "지난 일지 더 보기"}
                    </Button>
                  )}
                </div>
              )}
            </>
          );
        }}
      </LoadState>
    </Page>
  );
}
