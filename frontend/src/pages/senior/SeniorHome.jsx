import GlucoseChart from "../../components/charts/GlucoseChart.jsx";
import Button from "../../components/ui/Button.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { useReadings } from "../../hooks/useReadings.js";
import { formatDateTime, readingText, trendText } from "../../components/charts/format.js";

const CARD = "rounded-2xl border border-line bg-white p-5 sm:p-6";

function Latest({ reading }) {
  const trend = trendText(reading.trend);
  return (
    <section className={CARD}>
      <h1 className="text-xl font-bold">가장 최근 혈당</h1>
      {reading.value_mg_dl === null ? (
        <p className="mt-3 text-4xl font-bold">{readingText(reading)}</p>
      ) : (
        <p className="mt-3 flex items-baseline gap-2">
          <span className="text-7xl leading-none font-bold">{reading.value_mg_dl}</span>
          <span className="text-xl text-muted">mg/dL</span>
        </p>
      )}
      {trend && <p className="mt-3 text-xl font-semibold">{trend}</p>}
      <p className="mt-1 text-muted">{formatDateTime(reading.measured_at)} 측정</p>
    </section>
  );
}

function History({ readings }) {
  return (
    <section className={CARD}>
      <h2 className="text-xl font-bold">혈당 추이</h2>
      <p className="mt-1 mb-4 text-muted">최근 기록 {readings.length}건, 단위 mg/dL</p>
      <GlucoseChart readings={readings} />
      <details className="mt-4 border-t border-line pt-4">
        <summary className="cursor-pointer py-2 font-semibold">숫자로 보기</summary>
        <div className="mt-2 max-h-80 overflow-y-auto">
          <table className="w-full text-left tabular-nums">
            <thead className="sticky top-0 bg-white">
              <tr>
                <th scope="col" className="py-2">측정 시각</th>
                <th scope="col" className="py-2 text-right">혈당</th>
              </tr>
            </thead>
            <tbody>
              {readings.map((reading, index) => (
                <tr key={`${reading.measured_at}-${index}`} className="border-t border-line">
                  <td className="py-2">{formatDateTime(reading.measured_at)}</td>
                  <td className="py-2 text-right">{readingText(reading)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

export default function SeniorHome({ onSignedOut }) {
  const { loading, readings, error, reload } = useReadings(onSignedOut);

  return (
    <>
      {error && <Notice>{error}</Notice>}
      {readings.some((reading) => reading.source === "dexcom_sandbox") && (
        <p className="rounded-xl bg-[#dce9e5] px-4 py-3">연습용 가짜 혈당입니다. 실제 사람의 기록이 아닙니다.</p>
      )}
      {readings.length > 0 && (
        <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <Latest reading={readings[0]} />
          <History readings={readings} />
        </div>
      )}
      {readings.length === 0 && !error && (
        <section className={CARD}>
          <p>{loading ? "혈당 기록을 불러오는 중입니다." : "아직 저장된 혈당 기록이 없습니다."}</p>
        </section>
      )}
      <Button variant="secondary" className="w-full md:w-auto" disabled={loading} onClick={reload}>
        {loading ? "불러오는 중" : "새로고침"}
      </Button>
    </>
  );
}
