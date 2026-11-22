import { api } from "@/lib/axios";
import type { ApiSuccessResponse } from "@/types/api.types";
import type {
  EmailInput,
  LoginInput,
  LoginResponse,
  OtpInput,
  RegisterInput,
  RegisterResponse,
  ResetPasswordInput,
  VerifyEmailResponse,
} from "@/features/auth/types/auth.types";

export const authService = {
  register(input: RegisterInput) {
    return api.post<RegisterResponse>("/auth/register", input).then((res) => res.data);
  },
  verifyEmail(input: OtpInput) {
    return api.post<VerifyEmailResponse>("/auth/verify-email", input).then((res) => res.data);
  },
  resendVerification(input: EmailInput) {
    return api.post<ApiSuccessResponse>("/auth/resend-verification", input).then((res) => res.data);
  },
  login(input: LoginInput) {
    return api.post<LoginResponse>("/auth/login", input).then((res) => res.data);
  },
  forgotPassword(input: EmailInput) {
    return api.post<ApiSuccessResponse>("/auth/forgot-password", input).then((res) => res.data);
  },
  resetPassword(input: ResetPasswordInput) {
    return api.post<ApiSuccessResponse>("/auth/reset-password", input).then((res) => res.data);
  },
};