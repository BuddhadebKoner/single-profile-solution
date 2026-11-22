import { useMutation } from "@tanstack/react-query";
import { authService } from "@/services/auth.service";

export function useRegisterMutation() {
  return useMutation({ mutationFn: authService.register });
}

export function useVerifyEmailMutation() {
  return useMutation({ mutationFn: authService.verifyEmail });
}

export function useResendVerificationMutation() {
  return useMutation({ mutationFn: authService.resendVerification });
}

export function useLoginMutation() {
  return useMutation({ mutationFn: authService.login });
}

export function useForgotPasswordMutation() {
  return useMutation({ mutationFn: authService.forgotPassword });
}

export function useResetPasswordMutation() {
  return useMutation({ mutationFn: authService.resetPassword });
}