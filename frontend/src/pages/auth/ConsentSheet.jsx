import { useState } from "react";

import BottomSheet from "../../components/ui/BottomSheet.jsx";
import Button from "../../components/ui/Button.jsx";
import { Checkbox } from "../../components/ui/controls.jsx";
import Notice from "../../components/ui/Notice.jsx";
import { TERMS } from "../terms.js";

/*
 * Figma: 약관 동의 창. 모두 필수예요.
 * health: 민감정보(건강) 동의까지 받을지 (사용자만)
 */
export default function ConsentSheet({ health, onClose, onAgree }) {
  const items = TERMS.filter((t) => health || t.key !== "health");
  const [agreed, setAgreed] = useState({});
  const [open, setOpen] = useState(null); // 펼쳐 본 약관
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const all = items.every((t) => agreed[t.key]);

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await onAgree();
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };

  return (
    <BottomSheet onClose={busy ? undefined : onClose} label="약관 동의">
      <div className="border-b border-line pb-sm">
        <Checkbox checked={all} onChange={(on) => setAgreed(Object.fromEntries(items.map((t) => [t.key, on])))}>
          <span className="text-title2">약관 전체 동의</span>
        </Checkbox>
      </div>
      <ul className="py-sm">
        {items.map((t) => (
          <li key={t.key}>
            <div className="flex items-center justify-between gap-sm">
              <Checkbox
                checked={Boolean(agreed[t.key])}
                onChange={(on) => setAgreed({ ...agreed, [t.key]: on })}
                className="flex-1 py-md"
              >
                {t.agree}
              </Checkbox>
              <button
                type="button"
                aria-expanded={open === t.key}
                onClick={() => setOpen(open === t.key ? null : t.key)}
                className="shrink-0 cursor-pointer p-sm text-body font-medium text-muted"
              >
                보기
              </button>
            </div>
            {open === t.key && <p className="rounded-xl bg-subtle p-md text-caption text-muted">{t.body}</p>}
          </li>
        ))}
      </ul>
      {error && <Notice>{error}</Notice>}
      <Button className="mt-md" disabled={!all || busy} onClick={submit}>
        {busy ? "가입하는 중" : "동의하고 시작하기"}
      </Button>
    </BottomSheet>
  );
}
