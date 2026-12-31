import { Check, ChevronDown, ChevronRight, Lightbulb } from "lucide-react";
import { useCallback, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { fetchHealth, saveHealth, saveProfile } from "../api/profile.js";
import { DeokiFace } from "../components/ui/Art.jsx";
import BottomSheet, { SheetClose } from "../components/ui/BottomSheet.jsx";
import AddressFields from "../components/ui/AddressFields.jsx";
import Button, { TextButton } from "../components/ui/Button.jsx";
import { OptionGrid, RadioMark, Steps } from "../components/ui/controls.jsx";
import Notice from "../components/ui/Notice.jsx";
import { ButtonPair, Page } from "../components/ui/Screen.jsx";
import { LoadState } from "../components/ui/States.jsx";
import TextField from "../components/ui/TextField.jsx";
import Toast from "../components/ui/Toast.jsx";
import { range, ValueSheet } from "../components/ui/WheelSheet.jsx";
import { useSubject } from "../hooks/useCare.js";
import { useLoad } from "../hooks/useLoad.js";

// desc · care: 저장한 뒤 결과 카드에 나오는 안내. 진단 · 처방처럼 읽히는 말은 쓰지 않아요
export const DIABETES_TYPES = [
  {
    value: "type1",
    label: "1형 당뇨",
    desc: "몸에서 인슐린이 거의 만들어지지 않는 유형이에요.",
    care: "인슐린과 식사 시간을 거르지 않고, 혈당을 자주 확인해요.",
  },
  {
    value: "type2",
    label: "2형 당뇨",
    desc: "인슐린이 부족하거나 잘 듣지 않아 혈당이 오르는 유형. 가장 흔한 당뇨예요.",
    care: "꾸준한 복약과 함께 식단 관리와 운동, 체중 관리가 중요해요.",
  },
  {
    value: "pre",
    label: "당뇨병 전단계",
    desc: "혈당이 정상보다 높고 당뇨병 기준보다는 낮은 단계예요.",
    care: "식단 관리와 운동을 꾸준히 하고, 정기 검진으로 혈당을 확인해요.",
  },
  {
    value: "other",
    label: "기타 (임신성 · 약물 등)",
    desc: "임신이나 약물 등으로 혈당이 높아진 경우예요.",
    care: "식사를 거르지 않고, 혈당을 자주 기록해서 의사에게 보여 주세요.",
  },
  {
    value: "none",
    label: "해당 없음",
    desc: "당뇨 진단 없이 혈당을 함께 살펴봐요.",
    care: "단 음식을 줄이고 매일 조금씩 걸어요.",
  },
];
export const typeName = (value) => DIABETES_TYPES.find((t) => t.value === value)?.label;

const EMPTY = {
  gender: "female",
  height_cm: 160,
  weight_kg: 60,
  diabetes_type: "type2",
  very_high: 250,
  target_high: 180,
  target_low: 70,
  very_low: 54,
};

const BODY = {
  height_cm: { label: "키", items: range(130, 200), format: (v) => `${v} cm` },
  weight_kg: { label: "몸무게", items: range(30, 130), format: (v) => `${v} kg` },
};

const LIMITS = [
  { key: "very_high", label: "매우 높음", items: range(200, 350, 10), format: (v) => `${v} mg/dL 초과` },
  { key: "very_high", label: "높음", items: range(200, 350, 10), format: (v) => `${v} mg/dL 이하` },
  { key: "target_high", label: "목표", items: range(120, 200, 5), format: (v) => `${v} mg/dL 이하` },
  { key: "target_low", label: "낮음", items: range(60, 100, 5), format: (v) => `${v} mg/dL 미만` },
  { key: "very_low", label: "매우 낮음", items: range(50, 60), format: (v) => `${v} mg/dL 미만` },
];

/*
 * 건강 정보
 * 사용자 가입 직후(?first=1): 1/3 건강 정보 → 2/3 건강 설문 → 결과 → 3/3 주소 입력 (Figma 01 A′: 가입)
 * 내 정보에서, 또는 주보호자가 돌봄에서 열 때: 한 화면에서 보기 → [수정하기] → 고치기
 * 생년월일과 주소는 개인정보(AccountPages)에 있어요.
 */
export default function HealthPage() {
  const { linkId, senior } = useSubject();
  const [params] = useSearchParams();
  const first = params.get("first") === "1";
  const load = useCallback(() => fetchHealth(linkId), [linkId]);
  const state = useLoad(load);
  const title = senior ? `${senior.name}님 건강 정보` : "건강 정보 수정";
  if (!state.loading && !state.error) {
    if (first) return <HealthForm saved={state.data ?? EMPTY} />;
    return <HealthEdit title={title} saved={state.data} linkId={linkId} onSaved={state.setData} />;
  }
  return (
    <Page title={title} back>
      <LoadState state={state}>{() => null}</LoadState>
    </Page>
  );
}

const GENDERS = [
  { value: "female", label: "여성" },
  { value: "male", label: "남성" },
];

/** 가입 직후 세 단계 */
function HealthForm({ saved }) {
  const navigate = useNavigate();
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
      await saveHealth(form);
      setStep(3);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  if (step === 3) return <Result type={form.diabetes_type} onBack={() => setStep(2)} onDone={() => setStep(4)} />;
  if (step === 4) return <AddressStep onBack={() => setStep(3)} onDone={() => navigate("/home", { replace: true })} />;

  if (step === 1) {
    return (
      <Page title="건강 정보" back onBack={goBack} actions={<Button onClick={() => setStep(2)}>다음</Button>}>
        <Steps current={1} total={3} label="건강 정보" />
        <h2 className="text-title1 font-bold text-ink">몇 가지만 알려 주세요</h2>
        <p className="text-body text-muted">1분이면 끝나요</p>
        <div className="mt-lg flex flex-col gap-sm">
          <p className="text-body font-medium text-ink">성별</p>
          <OptionGrid label="성별" options={GENDERS} value={form.gender} onChange={(gender) => setForm({ ...form, gender })} />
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
      <Steps current={2} total={3} label="건강 설문" />
      <h2 className="text-title1 font-bold text-ink">진단 유형</h2>
      <TypeList value={form.diabetes_type} onPick={(type) => setForm({ ...form, diabetes_type: type })} />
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

function TypeList({ value, onPick }) {
  return (
    <div role="radiogroup" aria-label="진단 유형" className="flex flex-col gap-sm">
      {DIABETES_TYPES.map((t) => {
        const on = t.value === value;
        return (
          <button
            key={t.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onPick(t.value)}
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
  );
}

/** 처음에는 보기만, [수정하기]를 누르면 칸마다 고를 수 있어요. 아직 적은 것이 없으면(saved가 null) 바로 고치기 */
function HealthEdit({ title, saved, linkId, onSaved }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(saved ?? EMPTY);
  const [editing, setEditing] = useState(!saved);
  const [sheet, setSheet] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const close = () => setSheet(null);
  const set = (part) => {
    setForm({ ...form, ...part });
    close();
  };

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      await saveHealth(form, linkId);
      onSaved(form);
      setEditing(false);
      setDone(true);
    } catch (failure) {
      setError(failure.message);
    }
    setBusy(false);
  };

  const field = (key, label, text) => (
    <TextField as="button" type="button" label={label} icon={editing ? ChevronDown : undefined} disabled={!editing} readable onClick={() => setSheet(key)}>
      {text ?? <span className="text-ink-disabled">아직 없음</span>}
    </TextField>
  );

  return (
    <Page
      title={title}
      back
      className="px-2xl!"
      actions={
        editing ? (
          <ButtonPair>
            <Button variant="secondary" onClick={() => (saved ? (setForm(saved), setEditing(false), setError("")) : navigate(-1))}>
              취소
            </Button>
            <Button disabled={busy} onClick={save}>
              저장하기
            </Button>
          </ButtonPair>
        ) : (
          <Button onClick={() => (setDone(false), setEditing(true))}>수정하기</Button>
        )
      }
    >
      {error && <Notice>{error}</Notice>}
      <h2 className="-mb-sm text-body font-medium text-muted">기본 정보</h2>
      {field("gender", "성별", GENDERS.find((g) => g.value === form.gender)?.label)}
      {field("height_cm", "키", form.height_cm && `${form.height_cm} cm`)}
      {field("weight_kg", "몸무게", form.weight_kg && `${form.weight_kg} kg`)}
      <h2 className="mt-lg -mb-sm text-body font-medium text-muted">당뇨 정보</h2>
      {field("type", "진단 유형", typeName(form.diabetes_type))}
      {field("limits", "혈당 목표 범위", `${form.target_low} ~ ${form.target_high} mg/dL`)}
      {editing && <p className="text-caption text-muted">목표 범위 변경 전 의료진과 상담 필요</p>}

      {sheet === "gender" && (
        <BottomSheet onClose={close} label="성별 고르기">
          <OptionGrid label="성별" options={GENDERS} value={form.gender} onChange={(gender) => set({ gender })} />
          <SheetClose onClick={close} />
        </BottomSheet>
      )}
      {BODY[sheet] && (
        <ValueSheet {...BODY[sheet]} initial={form[sheet] ?? EMPTY[sheet]} onClose={close} onDone={(value) => set({ [sheet]: value })} />
      )}
      {sheet === "type" && (
        <BottomSheet onClose={close} label="진단 유형 고르기">
          <TypeList value={form.diabetes_type} onPick={(type) => set({ diabetes_type: type })} />
          <SheetClose onClick={close} />
        </BottomSheet>
      )}
      {sheet === "limits" && <LimitSheet form={form} onClose={close} onDone={set} />}
      {done && <Toast>건강 정보를 저장했어요</Toast>}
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

const HELPS = ["약 · 식사 · 운동 알림", "혈당이 위험하면 바로 알림", "보호자와 혈당 함께 보기"];

/** 저장한 뒤: 당뇨 종류 · 설명 · 관리 방법 → 덕이가 돕는 일 */
function Result({ type, onBack, onDone }) {
  const picked = DIABETES_TYPES.find((t) => t.value === type);
  return (
    <Page title="건강 정보" back onBack={onBack} actions={<Button onClick={onDone}>확인</Button>}>
      <Steps current={2} total={3} label="건강 설문" />
      <section className="flex flex-col gap-sm rounded-2xl bg-brand-soft p-lg">
        <p className="text-caption font-medium text-brand-dark">진단 유형</p>
        <h2 className="text-title1 font-bold text-ink">{picked.label}</h2>
        <p className="text-body text-ink">{picked.desc}</p>
        <p className="mt-xs flex gap-md rounded-xl border border-brand bg-page p-md text-body font-bold text-brand-dark">
          <Lightbulb size={24} className="shrink-0 text-brand-border" aria-hidden />
          <span className="min-w-0">{picked.care}</span>
        </p>
      </section>
      <section className="flex items-center gap-xl rounded-2xl border border-card-line p-lg">
        <span className="flex size-[72px] shrink-0 items-center justify-center rounded-full border-2 border-brand">
          <DeokiFace size={48} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-md">
          <h2 className="text-title2 font-bold text-ink">덕이가 이렇게 도와드려요</h2>
          <ul className="flex flex-col gap-md">
            {HELPS.map((text) => (
              <li key={text} className="flex gap-sm text-body text-ink">
                <Check size={18} className="mt-[3px] shrink-0 text-brand" aria-hidden />
                <span className="min-w-0">{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <p className="text-caption text-muted">
        진단이 아니에요.
        <br />
        정확한 내용은 담당 의사와 상의하세요.
      </p>
    </Page>
  );
}

/** 3/3 주소. 비워 두고 "나중에 하기"로 넘어갈 수 있고, 개인정보 관리에서 적을 수 있어요 */
function AddressStep({ onBack, onDone }) {
  const [address, setAddress] = useState({ postcode: "", road: "", detail: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const save = async () => {
    setBusy(true);
    setError("");
    try {
      await saveProfile({ address: { postcode: address.postcode, road: address.road.trim(), detail: address.detail.trim() } });
      onDone();
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };
  return (
    <Page
      title="주소 입력"
      back
      onBack={onBack}
      actions={
        <>
          <Button disabled={!address.road.trim() || busy} onClick={save}>
            {busy ? "저장하는 중" : "완료"}
          </Button>
          <TextButton onClick={onDone}>나중에 하기</TextButton>
        </>
      }
    >
      <Steps current={3} total={3} label="주소 입력" />
      <h2 className="text-title1 font-bold text-ink">사는 곳을 알려 주세요</h2>
      <p className="mb-lg text-body text-muted">119 신고 문자를 보낼 때 위치를 함께 알려요</p>
      <AddressFields address={address} onChange={setAddress} />
      {error && <Notice>{error}</Notice>}
    </Page>
  );
}
