import { useState } from "react";

import Button from "./Button.jsx";
import Notice from "./Notice.jsx";

export default function AppShell({ user, onLogout, children }) {
  const [error, setError] = useState("");

  const handleLogout = async () => {
    setError("");
    try {
      await onLogout();
    } catch (failure) {
      setError(failure.message);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-10 sm:px-6 lg:px-8">
      <header className="flex items-center justify-between gap-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <img src="/icons/icon.svg" alt="" className="size-12 rounded-xl" />
          <p className="truncate text-xl font-bold">{user.username}님</p>
        </div>
        <Button variant="secondary" className="shrink-0" onClick={handleLogout}>
          로그아웃
        </Button>
      </header>
      <main className="mt-4 space-y-5">
        {error && <Notice>{error}</Notice>}
        {children}
      </main>
    </div>
  );
}
