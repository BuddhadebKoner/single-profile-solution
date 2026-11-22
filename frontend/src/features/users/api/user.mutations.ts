import { useMutation } from "@tanstack/react-query";
import { userService } from "@/services/user.service";

export function useUpdateProfileMutation() {
  return useMutation({ mutationFn: userService.updateMe });
}

export function useVerifyEmailChangeMutation() {
  return useMutation({ mutationFn: userService.verifyEmailChange });
}

export function useResendEmailChangeMutation() {
  return useMutation({ mutationFn: userService.resendEmailChange });
}

export function useChangePasswordMutation() {
  return useMutation({ mutationFn: userService.changePassword });
}