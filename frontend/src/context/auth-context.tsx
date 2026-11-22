import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { User } from "@/features/auth/types/auth.types";
import { tokenUtils } from "@/utils/token.utils";
import {
  AuthContext,
  type AuthContextValue,
} from "@/context/auth-context-state";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => tokenUtils.get());
  const [user, setUserState] = useState<User | null>(null);

  const clearSession = useCallback(() => {
    tokenUtils.clear();
    setToken(null);
    setUserState(null);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => clearSession();
    window.addEventListener("auth:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("auth:unauthorized", handleUnauthorized);
  }, [clearSession]);

  const setSession = useCallback((newToken: string, newUser: User) => {
    tokenUtils.set(newToken);
    setToken(newToken);
    setUserState(newUser);
  }, []);

  const setUser = useCallback((newUser: User) => {
    setUserState(newUser);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token),
      setSession,
      setUser,
      clearSession,
    }),
    [clearSession, setSession, setUser, token, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
