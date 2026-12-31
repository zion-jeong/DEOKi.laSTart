import { useCallback, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { changePassword, fetchProfile, saveProfile, withdraw } from "../api/profile.js";
import AddressFields from "../components/ui/AddressFields.jsx";
import Button from "../components/ui/Button.jsx";
import ConfirmDialog from "../components/ui/ConfirmDialog.jsx";
import { Checkbox } from "../components/ui/controls.jsx";
import { Card, DeokiProfile, MenuRow, Row, Section } from "../components/ui/list.jsx";
import Notice from "../components/ui/Notice.jsx";
import { ButtonPair, Page } from "../components/ui/Screen.jsx";
import { LoadState } from "../components/ui/States.jsx";
import TextField from "../components/ui/TextField.jsx";
import { BirthSheet } from "../components/ui/WheelSheet.jsx";
import { isGuardian, isSenior, useAuth } from "../hooks/useAuth.js";
import { useCare, useSubject } from "../hooks/useCare.js";
import { useLoad } from "../hooks/useLoad.js";
import { birthText } from "./age.js";
import { emailHint, formatPhone, PHONE_RULE, pw2Hint, pwOk } from "./auth/validate.js";

/*
 * 내 계정 화면들 (사용자: 내 정보 > 개인정보 관리 / 보호자: 설정 > 개인정보 관리)
 * 두 역할이 같은 화면을 써요. 메뉴 이름만 달라요.
 */
export function AccountPage() {
  if (isGuardian(useAuth().user)) return <GuardianAccount />;
  return (
    <Page title="개인정보 관리" back className="pt-md!">
      <Section>
        <Row to="/my/profile/edit" label="개인정보 수정" />
        <Row to="/my/health" label="건강 정보 수정" />
        <Row to="/my/profile/password" label="비밀번호 변경" />
        <Row to="/my/profile/withdraw" label="회원 탈퇴" muted />
      </Section>
    </Page>
  );
}

const fetchMine = () => fetchProfile();
const maskPhone = (phone) => phone.replace(/^(\d+)-\d+-/, (_, head) => `${head}-****-`);

function GuardianAccount() {
  const { user } = useAuth();
  const { seniors } = useCare();
  const { data } = useLoad(fetchMine);
  const base = "/g/settings/account";
  return (
    <Page title="개인정보 관리" back className="pt-md!" gap="gap-[14px]">
      <section className="flex items-center gap-[14px] rounded-2xl border border-card-line bg-brand-subtle p-lg">
        <DeokiProfile />
        <span className="flex min-w-0 flex-col">
          <span className="text-title2 font-bold text-ink">{data?.name ?? user.name}</span>
          <span className="text-caption text-muted">보호자{data?.phone ? ` · ${maskPhone(data.phone)}` : ""}</span>
          <span className="text-caption font-medium text-ok-deep">돌봄 {seniors.length}명 연결 중</span>
        </span>
      </section>
      <Card className="py-xs!">
        <MenuRow to={`${base}/edit`} label="개인정보 수정" />
        <MenuRow to={`${base}/password`} label="비밀번호 변경" />
        <MenuRow to={`${base}/withdraw`} label="회원 탈퇴" muted />
      </Card>
    </Page>
  );
}

/**
 * 개인정보 보기 → [수정하기] → 고치기. 아이디는 못 바꿔요.
 * 본인 것과, 주보호자가 돌봄에서 여는 돌보는 분의 것(주소에 linkId)이 같은 화면이에요.
 */
export function ProfileEditPage() {
  const { linkId } = useParams();
  const { senior } = useSubject();
  const state = useLoad(useCallback(() => fetchProfile(linkId), [linkId]));
  const title = linkId ? `${senior.name}님 개인정보` : "개인정보 수정";
  if (!state.data) {
    return (
      <Page title={title} back>
        <LoadState state={state}>{() => null}</LoadState>
      </Page>
    );
  }
  return <ProfileForm title={title} linkId={linkId} profile={state.data} onSaved={state.setData} />;
}

const addressText = (address) => [address?.road, address?.detail].filter(Boolean).join(", ");

function ProfileForm({ title, linkId, profile, onSaved }) {
  const { user, refresh } = useAuth();
  const care = useCare();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(profile);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const senior = Boolean(linkId) || isSenior(user); // 생년월일과 주소는 사용자에게만 있어요
  const valid = form.name.trim() && PHONE_RULE.test(form.phone) && (linkId || !emailHint(form.email));

  const save = async () => {
    setBusy(true);
    setError("");
    const change = { name: form.name.trim(), phone: form.phone };
    if (!linkId) change.email = (form.email ?? "").trim();
    if (senior) {
      const road = form.address?.road?.trim() ?? "";
      change.birth_date = form.birth_date;
      change.address = road ? { postcode: form.address.postcode ?? "", road, detail: form.address.detail?.trim() ?? "" } : null;
    }
    try {
      const saved = await saveProfile(change, linkId);
      onSaved(saved);
      setForm(saved);
      if (linkId) care.reload();
      else refresh();
      setEditing(false);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  const field = (key, format = (v) => v) => ({
    value: form[key] ?? "",
    readOnly: !editing,
    clearable: editing,
    onClear: () => setForm({ ...form, [key]: "" }),
    onChange: (e) => setForm({ ...form, [key]: format(e.target.value) }),
  });

  return (
    <Page
      title={title}
      back
      className="px-2xl!"
      actions={
        editing ? (
          <ButtonPair>
            <Button variant="secondary" onClick={() => (setForm(profile), setEditing(false), setError(""))}>
              취소
            </Button>
            <Button disabled={!valid || busy} onClick={save}>
              저장하기
            </Button>
          </ButtonPair>
        ) : (
          <Button onClick={() => setEditing(true)}>수정하기</Button>
        )
      }
    >
      {error && <Notice>{error}</Notice>}
      {!linkId && (
        <>
          <p className="text-body font-medium text-muted">로그인 정보</p>
          <TextField label="아이디" value={profile.username} disabled />
        </>
      )}
      <p className={`text-body font-medium text-muted ${linkId ? "" : "mt-lg"}`}>{linkId ? `${profile.name}님 정보` : "프로필"}</p>
      <TextField label="이름" maxLength={20} {...field("name")} />
      {senior && (
        <TextField as="button" type="button" label="생년월일" disabled={!editing} readable onClick={() => setPicking(true)}>
          {form.birth_date ? birthText(form.birth_date) : <span className="text-ink-disabled">{editing ? "눌러서 고르기" : "아직 없음"}</span>}
        </TextField>
      )}
      <TextField label="휴대폰 번호" inputMode="numeric" {...field("phone", formatPhone)} />
      {senior &&
        (editing ? (
          <AddressFields address={form.address} onChange={(address) => setForm({ ...form, address })} />
        ) : (
          <TextField as="p" label="주소">
            {addressText(form.address) || <span className="text-ink-disabled">아직 없음</span>}
          </TextField>
        ))}
      {!linkId && (
        <TextField
          label="이메일"
          optional
          type="email"
          placeholder="example@email.com"
          {...field("email")}
          hint={editing ? emailHint(form.email) : null}
        />
      )}
      {picking && (
        <BirthSheet
          initial={form.birth_date || undefined}
          onClose={() => setPicking(false)}
          onDone={(birth) => {
            setForm({ ...form, birth_date: birth });
            setPicking(false);
          }}
        />
      )}
    </Page>
  );
}

export function PasswordPage() {
  const navigate = useNavigate();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      await changePassword(current, password);
      setDone(true);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <Page title="비밀번호 변경" actions={<Button onClick={() => navigate(-1)}>확인</Button>}>
        <p className="py-[64px] text-center text-title1 font-bold text-ink">비밀번호를 바꿨어요</p>
      </Page>
    );
  }

  const ruleHint = { tone: password && !pwOk(password) ? "error" : "info", text: "4글자 이상" };
  return (
    <Page
      title="비밀번호 변경"
      back
      actions={
        <ButtonPair>
          <Button variant="secondary" onClick={() => navigate(-1)}>
            취소
          </Button>
          <Button disabled={!current || !pwOk(password) || password !== again || busy} onClick={save}>
            변경하기
          </Button>
        </ButtonPair>
      }
    >
      <TextField
        label="현재 비밀번호"
        type="password"
        autoComplete="current-password"
        placeholder="지금 쓰는 비밀번호를 입력해 주세요"
        value={current}
        onChange={(e) => (setCurrent(e.target.value), setError(""))}
        hint={error ? { tone: "error", text: error } : null}
      />
      <TextField
        label="새 비밀번호"
        type="password"
        autoComplete="new-password"
        placeholder="새 비밀번호를 입력해 주세요"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        hint={ruleHint}
      />
      <TextField
        label="새 비밀번호 확인"
        type="password"
        autoComplete="new-password"
        placeholder="한 번 더 입력해 주세요"
        value={again}
        onChange={(e) => setAgain(e.target.value)}
        hint={pw2Hint(password, again)}
      />
    </Page>
  );
}

const LOSS = {
  senior: [
    "혈당 기록, 일정, 보고서가 모두 지워져요",
    "연결된 보호자가 위급 시 알림을 받지 못해요",
    "덕이 로봇과 혈당측정기 연결이 해제돼요",
    "지운 기록은 다시 되돌릴 수 없어요",
  ],
  guardian: [
    "내 계정 정보와 설정이 지워져요",
    "돌보는 분의 알림을 더 이상 받지 못해요",
    "돌보는 분의 혈당 기록은 지워지지 않아요",
  ],
};

export function WithdrawPage() {
  const { user, check } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [read, setRead] = useState(false);
  const [asking, setAsking] = useState(false);

  const leave = async () => {
    await withdraw(password);
    await check();
    navigate("/start", { replace: true });
  };

  return (
    <Page
      title="회원 탈퇴"
      back
      actions={
        <ButtonPair>
          <Button variant="dangerLine" onClick={() => navigate(-1)}>
            취소
          </Button>
          <Button variant="danger" disabled={!password || !read} onClick={() => setAsking(true)}>
            탈퇴하기
          </Button>
        </ButtonPair>
      }
    >
      <h2 className="text-title1 font-bold text-ink">탈퇴 전 꼭 확인</h2>
      <ul className="flex list-disc flex-col gap-sm rounded-2xl bg-fill py-lg pr-lg pl-3xl text-body text-ink">
        {LOSS[user.role].map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
      <TextField
        label="비밀번호 확인"
        type="password"
        autoComplete="current-password"
        placeholder="비밀번호를 입력해 주세요"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <Checkbox checked={read} onChange={setRead}>
        위 내용을 모두 확인했어요
      </Checkbox>
      {asking && (
        <ConfirmDialog
          title="정말 탈퇴할까요?"
          desc={`탈퇴하면 ${user.role === "guardian" ? "내 계정이" : "모든 기록이"} 지워지고\n다시 되돌릴 수 없어요.`}
          confirm="탈퇴"
          variant="danger"
          cancelVariant="dangerLine"
          onConfirm={leave}
          onClose={() => setAsking(false)}
        />
      )}
    </Page>
  );
}
