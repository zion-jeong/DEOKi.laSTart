import { useCallback, useEffect, useState } from "react";

import * as authApi from "../api/auth.js";

/** 로그인 상태. status: loading | guest | user | error */
export function useAuth() {
  const [state, setState] = useState({ status: "loading", user: null, error: "" });

  const check = useCallback(
    () =>
      authApi.fetchMe().then(
        (user) => setState({ status: "user", user, error: "" }),
        (error) =>
          setState(
            error.status === 401
              ? { status: "guest", user: null, error: "" }
              : { status: "error", user: null, error: error.message },
          ),
      ),
    [],
  );

  useEffect(() => {
    check();
  }, [check]);

  const login = async (username, password) => {
    const user = await authApi.login(username, password);
    setState({ status: "user", user, error: "" });
  };

  const logout = async () => {
    await authApi.logout();
    setState({ status: "guest", user: null, error: "" });
  };

  return { ...state, check, login, logout };
}
