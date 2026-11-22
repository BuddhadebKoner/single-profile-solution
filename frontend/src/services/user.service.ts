import { api } from "@/lib/axios";
import type { ApiSuccessResponse } from "@/types/api.types";
import type {
  ChangePasswordInput,
  ChangePasswordResponse,
  ProfileResponse,
  UpdateProfileInput,
  UpdateProfileResponse,
} from "@/features/users/types/user.types";

export const userService = {
  getMe() {
    return api.get<ProfileResponse>("/users/me").then((res) => res.data);
  },
  updateMe(input: UpdateProfileInput) {
    return api.put<UpdateProfileResponse>("/users/me", input).then((res) => res.data);
  },
  verifyEmailChange(input: { otp: string }) {
    return api.post<UpdateProfileResponse>("/users/me/email/verify", input).then((res) => res.data);
  },
  resendEmailChange() {
    return api.post<ApiSuccessResponse>("/users/me/email/resend").then((res) => res.data);
  },
  changePassword(input: ChangePasswordInput) {
    return api.put<ChangePasswordResponse>("/users/me/password", input).then((res) => res.data);
  },
};