import { useState } from "react";

import Button from "../../components/ui/Button.jsx";
import Notice from "../../components/ui/Notice.jsx";

const INPUT = "mt-2 block min-h-14 w-full rounded-xl border border-[#83958f] bg-white px-4 text-xl font-normal";

export default function LoginPage({ onLogin }) {
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setSending(true);
    try {
      await onLogin(form.get("username"), form.get("password"));
    } catch (failure) {
      setError(failure.message);
      setSending(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <img src="/icons/icon.svg" alt="" className="size-20 rounded-2xl" />
      <h1 className="mt-5 text-3xl font-bold">진돌이·진순이</h1>
      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <label className="block font-semibold">
          아이디
          <input name="username" required autoComplete="username" autoCapitalize="none" className={INPUT} />
        </label>
        <label className="block font-semibold">
          비밀번호
          <input name="password" type="password" required autoComplete="current-password" className={INPUT} />
        </label>
        {error && <Notice>{error}</Notice>}
        <Button type="submit" disabled={sending} className="w-full">
          {sending ? "로그인하는 중" : "로그인"}
        </Button>
      </form>
    </main>
  );
}
