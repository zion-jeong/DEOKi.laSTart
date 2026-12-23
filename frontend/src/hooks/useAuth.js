import { createContext, createElement, useCallback, useContext, useEffect, useState } from "react";

import * as authApi from "../api/auth.js";

const AuthContext = createContext(null);

/**
 * 로그인 상태를 앱 전체가 같이 쓰도록 맨 위에서 한 번만 감싸요.
 * status: loading | guest | user | error
 */
export function AuthProvider({ children }) {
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

  /** 로그인한 채로 내 정보(🔔 개수 · 연결 상태)만 새로 받아요. 잠깐 실패해도 화면은 그대로 두고, 로그아웃됐으면 로그인으로 */
  const refresh = useCallback(
    () =>
      authApi.fetchMe().then(
        (user) => setState({ status: "user", user, error: "" }),
        (error) => {
          if (error.status === 401) setState({ status: "guest", user: null, error: "" });
        },
      ),
    [],
  );

  const login = async (username, password) => {
    const user = await authApi.login(username, password);
    setState({ status: "user", user, error: "" });
    return user;
  };

  const logout = async () => {
    await authApi.logout();
    setState({ status: "guest", user: null, error: "" });
  };

  const signup = async (data) => {
    const user = await authApi.signup(data);
    setState({ status: "user", user, error: "" });
    return user;
  };

  const value = { ...state, check, refresh, login, logout, signup };
  return createElement(AuthContext.Provider, { value }, children);
}

/** 로그인한 사람(user)과 로그인 · 로그아웃 · 가입 함수 */
export function useAuth() {
  return useContext(AuthContext);
}

/** 서버 역할 이름 → 화면 갈래 */
export const isSenior = (user) => user?.role === "senior";
export const isGuardian = (user) => user?.role === "guardian";

/** 로그인한 뒤 처음 갈 화면. 보호자는 연결도, 승인 기다리는 요청도 없으면 연결 화면으로 */
export function homePath(user) {
  if (isSenior(user)) return "/home";
  return user?.linked_senior === null && !user?.waiting_count ? "/link" : "/g/home";
}
