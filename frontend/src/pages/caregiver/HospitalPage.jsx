import { Check } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { createPortal } from "react-dom";

import { fetchReadingsBetween } from "../../api/glucose.js";
import { fetchHealth } from "../../api/profile.js";
import { fetchSchedules } from "../../api/schedules.js";
import Button from "../../components/ui/Button.jsx";
import { ChatButton } from "../../components/ui/Chatbot.jsx";
import { Segments } from "../../components/ui/controls.jsx";
import { Card } from "../../components/ui/list.jsx";
import { ButtonPair, Page } from "../../components/ui/Screen.jsx";
import { LoadState } from "../../components/ui/States.jsx";
import { StatusChip } from "../../components/ui/Status.jsx";
import { useSubject } from "../../hooks/useCare.js";
import { useDisplay } from "../../hooks/useDisplay.js";
import { useLoad } from "../../hooks/useLoad.js";
import { dateKeyOf } from "../senior/dailyReport.js";
import { NoReadings } from "../senior/ReportLayout.jsx";
import { periodRange } from "../senior/reportPeriod.js";
import { hospitalReport } from "./hospitalReport.js";
import HospitalSheet from "./HospitalSheet.jsx";
import { careLevelOf, countStatus, targetStatus } from "./level.js";

const PERIODS = [14, 30, 90].map((d) => ({ value: d, label: `${d}일` }));
const CONTENTS = ["환자 정보 · 요약 4칸 · 시간대별 혈당 그래프", "날짜별 혈당 · 복약 기록표", "저혈당 ▼ · 고혈당 ▲ 표시 (흑백 인쇄 가능)"];

const shortDay = (date) => {
  const [, m, d] = dateKeyOf(date).split("-");
  return `${Number(m)}월 ${Number(d)}일`;
};
// 없어도 리포트는 만들 수 있는 값 (서버 준비 전이면 빈칸으로 둬요)
const orNull = (promise) => promise.catch((error) => (error.notReady ? null : Promise.reject(error)));

/* 병원 제출용 혈당 리포트 (Figma: 병원 제출용 리포트). 저장은 휴대폰 인쇄 화면의 'PDF로 저장'을 써요 */
export default function HospitalPage() {
  const { senior, linkId } = useSubject();
  const [days, setDays] = useState(14);
  const { hideBot } = useDisplay();
  const [preview, setPreview] = useState(false);
  const range = useMemo(() => periodRange(days, new Date()), [days]);
  const state = useLoad(
    useCallback(async () => {
      const [readings, schedules, health] = await Promise.all([
        fetchReadingsBetween(range.start, range.end, linkId),
        orNull(fetchSchedules(dateKeyOf(range.start), dateKeyOf(range.end), linkId)),
        orNull(fetchHealth(linkId)),
      ]);
      return { report: hospitalReport(readings, schedules, range), health };
    }, [range, linkId]),
  );
  const report = state.data?.report;
  const sheet = report && (
    <HospitalSheet
      report={report}
      health={state.data.health}
      name={senior.name}
      period={`${dateKeyOf(range.start)} ~ ${dateKeyOf(range.end)} (${days}일)`}
    />
  );

  return (
    <Page
      title={preview ? "미리보기" : `${senior.name}님 병원 제출용 리포트`}
      back
      onBack={preview ? () => setPreview(false) : undefined}
      tab="guardian"
      chatbot={!report}
      gap="gap-md"
      className="pt-md!"
    >
      {preview ? (
        <div className="-mx-lg overflow-x-auto bg-fill p-md">
          <div className="w-[720px] bg-white p-xl shadow-[0_1px_6px_#00000026]">{sheet}</div>
        </div>
      ) : (
        <>
          <p className="text-sub font-medium text-ink">
            {shortDay(range.start)} ~ {shortDay(range.end)}
          </p>
          <Segments label="기간" options={PERIODS} value={days} onChange={setDays} />
          <LoadState state={state}>{() => (report ? <Summary report={report} /> : <NoReadings />)}</LoadState>
        </>
      )}
      {report && (
        <>
          <ButtonPair>
            {/* 떠 있는 덕이가 버튼을 가리지 않게 같은 줄에 둬요 (Figma 766:323) */}
            {!hideBot && <ChatButton />}
            <Button variant="secondary" size="md" onClick={() => setPreview(!preview)}>
              {preview ? "닫기" : "미리보기"}
            </Button>
            <Button variant="share" size="md" className="font-bold!" onClick={() => window.print()}>
              PDF 저장 · 공유
            </Button>
          </ButtonPair>
          <p className="text-mini text-muted">앱에 모인 기록으로 만든 진료 참고용 자료예요.</p>
        </>
      )}
      {/* 인쇄할 때는 이 종이만 나와요 (index.css의 @media print) */}
      {sheet && createPortal(<div className="print-sheet">{sheet}</div>, document.body)}
    </Page>
  );
}

function Summary({ report }) {
  const tiles = [
    ["평균 혈당", report.average, `mg/dL · GMI ${report.gmi}%`, careLevelOf(report.average).status],
    ["목표 범위 비율", `${report.target}%`, `높음 ${report.high}% · 낮음 ${report.low}%`, targetStatus(report.target)],
    ["낮은 혈당 횟수", `${report.lows}번`, `70 미만 · 54 미만 ${report.veryLows}번`, countStatus(report.lows, report.veryLows)],
    ["기록률", `${report.recorded}%`, `하루 평균 ${report.perDay}번 측정`, targetStatus(report.recorded)],
  ];
  return (
    <>
      <dl className="grid grid-cols-2 gap-[10px]">
        {tiles.map(([name, value, sub, status]) => (
          <div key={name} className="flex flex-col rounded-2xl border border-card-line bg-page p-[14px]">
            <dt className="flex flex-wrap items-center justify-between gap-xs text-mini text-muted">
              {name} <StatusChip status={status} />
            </dt>
            <dd className="text-large font-bold text-ink">{value}</dd>
            <dd className="text-mini text-muted">{sub}</dd>
          </div>
        ))}
      </dl>
      <Card title="PDF 미리보기" right={<span className="text-mini text-muted">A4 세로</span>}>
        <div className="flex justify-center gap-md" aria-hidden>
          <Paper title="요약">
            <span className="h-[8px] rounded-[2px] bg-tone-danger" />
            <span className="h-[20px] w-[46px] rounded-[2px] bg-cream" />
            <span className="h-[20px] w-[46px] rounded-[2px] bg-cream" />
            <span className="h-[12px] rounded-[2px] bg-ok-soft" />
          </Paper>
          <Paper title="날짜별 기록">
            <span className="h-[8px] rounded-[2px] bg-tone-danger" />
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <span key={n} className="h-[6px] rounded-[2px] bg-card-line" />
            ))}
          </Paper>
        </div>
        <ul className="mt-md flex flex-col gap-xs">
          {CONTENTS.map((text) => (
            <li key={text} className="flex items-center gap-sm text-caption text-muted">
              <Check size={15} className="shrink-0 text-ok-text" aria-hidden />
              {text}
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

function Paper({ title, children }) {
  return (
    <span className="flex h-[112px] w-[100px] flex-col gap-[6px] rounded-[4px] border border-card-line p-[10px]">
      <span className="text-[0.625rem] leading-[0.75rem] font-bold text-muted">{title}</span>
      {children}
    </span>
  );
}
