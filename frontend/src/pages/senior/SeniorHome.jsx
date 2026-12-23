// [백엔드 임시 화면] 12-22 백엔드가 고친 화면이에요 (추세 문구 · 연습용 혈당 안내 삭제, 혈당 직접 입력 버튼 · 직접 입력 표시 추가). 프론트엔드에서 확인해 주세요.
import { useLocation, useNavigate } from "react-router-dom";

import GlucoseChart from "../../components/charts/GlucoseChart.jsx";
import Button from "../../components/ui/Button.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { useReadings } from "../../hooks/useReadings.js";
import { formatDateTime, readingText } from "../../components/charts/format.js";

const CARD = "rounded-2xl border border-line bg-white p-5 sm:p-6";

function Latest({ reading }) {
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
                  <td className="py-2 text-right">
                    {readingText(reading)}
                    {reading.reading_source === "manual" && <span className="ml-1 text-muted">(직접 입력)</span>}
                  </td>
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
  const navigate = useNavigate();
  // 직접 입력 화면에서 저장하고 돌아오면 알려 줘요
  const saved = useLocation().state?.saved;

  return (
    <>
      {saved && <p className="rounded-xl bg-ok-subtle px-4 py-3 font-medium text-ok-text">혈당을 저장했어요</p>}
      {error && <Notice>{error}</Notice>}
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
      <Button className="w-full md:w-auto" onClick={() => navigate("/glucose/new")}>
        혈당 직접 입력
      </Button>
      <Button variant="secondary" className="w-full md:w-auto" disabled={loading} onClick={reload}>
        {loading ? "불러오는 중" : "새로고침"}
      </Button>
    </>
  );
}
