import { Check, ChevronRight } from "lucide-react";
import { useCallback, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { fetchHealth, saveHealth } from "../api/profile.js";
import BottomSheet from "../components/ui/BottomSheet.jsx";
import Button from "../components/ui/Button.jsx";
import { RadioMark } from "../components/ui/controls.jsx";
import Notice from "../components/ui/Notice.jsx";
import { Page } from "../components/ui/Screen.jsx";
import { LoadState } from "../components/ui/States.jsx";
import TextField from "../components/ui/TextField.jsx";
import { range, ValueSheet } from "../components/ui/WheelSheet.jsx";
import { useSubject } from "../hooks/useCare.js";
import { useLoad } from "../hooks/useLoad.js";

export const DIABETES_TYPES = [
  { value: "type1", label: "1형 당뇨", desc: "몸에서 인슐린이 거의 만들어지지 않는 유형이에요." },
  { value: "type2", label: "2형 당뇨", desc: "인슐린이 부족하거나 잘 듣지 않아 혈당이 오르는 유형. 가장 흔한 당뇨예요." },
  { value: "pre", label: "당뇨병 전단계", desc: "혈당이 정상보다 높고 당뇨병 기준보다는 낮은 단계예요." },
  { value: "other", label: "기타 (임신성 · 약물 등)", desc: "임신이나 약물 등으로 혈당이 높아진 경우예요." },
  { value: "none", label: "해당 없음", desc: "당뇨 진단 없이 혈당을 함께 살펴봐요." },
];

const EMPTY = {
  gender: "female",
  height_cm: 160,
  weight_kg: 60,
  age: 75,
  diabetes_type: "type2",
  very_high: 250,
  target_high: 180,
  target_low: 70,
  very_low: 54,
};

const BODY = {
  height_cm: { label: "키", items: range(130, 200), format: (v) => `${v} cm` },
  weight_kg: { label: "몸무게", items: range(30, 130), format: (v) => `${v} kg` },
  age: { label: "나이(만)", items: range(20, 110), format: (v) => `만 ${v}세` },
};

const LIMITS = [
  { key: "very_high", label: "매우 높음", items: range(200, 350, 10), format: (v) => `${v} mg/dL 초과` },
  { key: "very_high", label: "높음", items: range(200, 350, 10), format: (v) => `${v} mg/dL 이하` },
  { key: "target_high", label: "목표", items: range(120, 200, 5), format: (v) => `${v} mg/dL 이하` },
  { key: "target_low", label: "낮음", items: range(60, 100, 5), format: (v) => `${v} mg/dL 미만` },
  { key: "very_low", label: "매우 낮음", items: range(50, 60), format: (v) => `${v} mg/dL 미만` },
];

/*
 * 건강 정보 (Figma: 건강 정보 1/2 · 2/2 · 설문 결과)
 * 사용자 가입 직후와, 주보호자가 돌봄 탭에서 수정할 때 같이 써요.
 */
export default function HealthPage() {
  const { linkId } = useSubject();
  const load = useCallback(() => fetchHealth(linkId), [linkId]);
  const state = useLoad(load);
  if (state.data || (!state.loading && !state.error)) {
    return <HealthForm saved={state.data ?? EMPTY} linkId={linkId} />;
  }
  return (
    <Page title="건강 정보" back>
      <LoadState state={state}>{() => null}</LoadState>
    </Page>
  );
}

function HealthForm({ saved, linkId }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const first = params.get("first") === "1";
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ ...EMPTY, ...saved });
  const [sheet, setSheet] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const goBack = () => (step === 2 ? setStep(1) : navigate(-1));
  const save = async () => {
    setBusy(true);
    setError("");
    try {
      await saveHealth(form, linkId);
      if (linkId) navigate(-1);
      else setStep(3);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  if (step === 3) {
    return <Result type={form.diabetes_type} onDone={() => (first ? navigate("/home", { replace: true }) : navigate(-1))} />;
  }

  if (step === 1) {
    return (
      <Page title="건강 정보" back onBack={goBack} actions={<Button onClick={() => setStep(2)}>다음</Button>}>
        <p className="text-caption font-medium text-brand-dark">1 / 2</p>
        <h2 className="text-title1 font-bold text-ink">몇 가지만 알려 주세요</h2>
        <p className="text-body text-muted">1분이면 끝나요</p>
        <div className="mt-lg flex flex-col gap-sm">
          <p className="text-body font-medium text-ink">성별</p>
          <div className="flex gap-xs" role="radiogroup" aria-label="성별">
            {[
              ["female", "여성"],
              ["male", "남성"],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={form.gender === value}
                onClick={() => setForm({ ...form, gender: value })}
                className={`h-[60px] flex-1 cursor-pointer rounded-2xl text-title2 font-bold text-ink ${
                  form.gender === value ? "border-2 border-brand-border bg-brand-subtle" : "border border-line bg-page"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {Object.entries(BODY).map(([key, b]) => (
          <TextField key={key} as="button" type="button" label={b.label} onClick={() => setSheet(key)}>
            {b.format(form[key])}
          </TextField>
        ))}
        {BODY[sheet] && (
          <ValueSheet
            {...BODY[sheet]}
            initial={form[sheet]}
            onClose={() => setSheet(null)}
            onDone={(value) => {
              setForm({ ...form, [sheet]: value });
              setSheet(null);
            }}
          />
        )}
      </Page>
    );
  }

  return (
    <Page
      title="건강 정보"
      back
      onBack={goBack}
      actions={
        <Button disabled={busy} onClick={save}>
          {busy ? "저장하는 중" : "저장"}
        </Button>
      }
    >
      <p className="text-caption font-medium text-brand-dark">2 / 2</p>
      <h2 className="text-title1 font-bold text-ink">진단 유형</h2>
      <div role="radiogroup" aria-label="진단 유형" className="flex flex-col gap-sm">
        {DIABETES_TYPES.map((t) => {
          const on = t.value === form.diabetes_type;
          return (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setForm({ ...form, diabetes_type: t.value })}
              className={`flex min-h-[56px] w-full cursor-pointer items-center gap-md rounded-xl px-lg text-left text-body ${
                on ? "border-2 border-brand-border bg-brand-subtle font-bold text-ink" : "border border-line text-ink"
              }`}
            >
              <RadioMark on={on} />
              {t.label}
            </button>
          );
        })}
      </div>
      <h2 className="mt-xl text-title1 font-bold text-ink">정상 혈당 목표</h2>
      <button
        type="button"
        onClick={() => setSheet("limits")}
        className="flex min-h-[56px] w-full cursor-pointer items-center justify-between rounded-xl border border-line px-lg text-left text-body font-medium text-brand-dark"
      >
        {form.target_low} ~ {form.target_high} mg/dL
        <ChevronRight size={20} aria-hidden />
      </button>
      {error && <Notice>{error}</Notice>}
      {sheet === "limits" && (
        <LimitSheet
          form={form}
          onClose={() => setSheet(null)}
          onDone={(limits) => {
            setForm({ ...form, ...limits });
            setSheet(null);
          }}
        />
      )}
    </Page>
  );
}

function LimitSheet({ form, onClose, onDone }) {
  const [limits, setLimits] = useState({
    very_high: form.very_high,
    target_high: form.target_high,
    target_low: form.target_low,
    very_low: form.very_low,
  });
  const [picking, setPicking] = useState(null);
  if (picking) {
    return (
      <ValueSheet
        {...picking}
        initial={limits[picking.key]}
        onClose={() => setPicking(null)}
        onDone={(value) => {
          setLimits({ ...limits, [picking.key]: value });
          setPicking(null);
        }}
      />
    );
  }
  return (
    <BottomSheet onClose={onClose} label="정상 혈당 목표">
      <h2 className="text-center text-title1 font-bold text-ink">정상 혈당 목표</h2>
      <p className="mt-sm text-center text-caption text-muted">진단 유형의 기준값을 확인하세요</p>
      <p className="mb-lg text-center text-caption font-medium text-warn-text">
        기준값을 바꾸기 전에 꼭 전문 의료진과 상담하세요
      </p>
      {LIMITS.map((l) => (
        <button
          key={l.label}
          type="button"
          onClick={() => setPicking(l)}
          className="flex min-h-[56px] w-full cursor-pointer items-center gap-sm border-b border-line px-xs text-body text-ink active:bg-fill"
        >
          <span className="flex-1 text-left">{l.label}</span>
          {l.format(limits[l.key])}
          <ChevronRight size={20} aria-hidden />
        </button>
      ))}
      <Button className="mt-xl" onClick={() => onDone(limits)}>
        반영
      </Button>
    </BottomSheet>
  );
}

function Result({ type, onDone }) {
  const picked = DIABETES_TYPES.find((t) => t.value === type);
  return (
    <Page title="건강 정보" actions={<Button onClick={onDone}>확인</Button>}>
      <section className="flex flex-col gap-xs rounded-2xl bg-brand-soft p-lg">
        <p className="text-caption font-medium text-brand-dark">설문 결과</p>
        <h2 className="text-title1 font-bold text-ink">{picked.label}</h2>
        <p className="text-body text-ink">{picked.desc}</p>
      </section>
      <section className="flex flex-col gap-md rounded-2xl border border-line p-lg">
        <h2 className="text-title2 font-bold text-ink">덕이가 이렇게 도와드려요</h2>
        {["약 · 혈당 측정 시간 알림", "혈당이 위험하면 바로 알림", "보호자와 혈당 함께 보기"].map((text) => (
          <p key={text} className="flex items-center gap-sm text-body text-ink">
            <Check size={18} className="text-brand-dark" aria-hidden />
            {text}
          </p>
        ))}
      </section>
      <p className="text-caption text-muted">
        진단이 아니에요.
        <br />
        정확한 내용은 담당 의사와 상의하세요.
      </p>
    </Page>
  );
}
