import { createContext } from "react";
import type { User } from "@/features/auth/types/auth.types";

export interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  setSession: (token: string, user: User) => void;
  setUser: (user: User) => void;
  clearSession: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
