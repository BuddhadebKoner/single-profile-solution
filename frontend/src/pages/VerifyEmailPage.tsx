import { type FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useVerifyEmailMutation, useResendVerificationMutation } from "@/features/auth/api/auth.mutations";
import { getApiErrorMessage } from "@/lib/api-error";
import { FormError } from "@/components/FormError";
import { FormSuccess } from "@/components/FormSuccess";

export function VerifyEmailPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const initialEmail = typeof location.state === "object" && location.state
    ? String((location.state as { email?: string }).email || "")
    : "";
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const verify = useVerifyEmailMutation();
  const resend = useResendVerificationMutation();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await verify.mutateAsync({ email, otp });
      navigate("/login", { state: { message: "Email verified. You can now log in." } });
    } catch (err) {
      setError(getApiErrorMessage(err, "Verification failed"));
    }
  }

  async function resendOtp() {
    setError(null);
    setSuccess(null);
    try {
      const response = await resend.mutateAsync({ email });
      setSuccess(response.message);
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not resend OTP"));
    }
  }

  return (
    <section className="card auth-card">
      <h1>Verify email</h1>
      <FormError message={error} />
      <FormSuccess message={success} />
      <form onSubmit={submit}>
        <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <label>6-digit OTP<input inputMode="numeric" pattern="[0-9]{6}" value={otp} onChange={(event) => setOtp(event.target.value)} required /></label>
        <button className="primary-button" type="submit" disabled={verify.isPending}>
          {verify.isPending ? "Verifying..." : "Verify email"}
        </button>
      </form>
      <button className="secondary-button" type="button" onClick={resendOtp} disabled={resend.isPending}>
        Resend verification OTP
      </button>
      <p className="form-footer"><Link to="/login">Back to login</Link></p>
    </section>
  );
}
