import { type FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useResetPasswordMutation } from "@/features/auth/api/auth.mutations";
import { getApiErrorMessage } from "@/lib/api-error";
import { FormError } from "@/components/FormError";

export function ResetPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const initialEmail =
    typeof location.state === "object" && location.state
      ? String((location.state as { email?: string }).email || "")
      : "";
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const reset = useResetPasswordMutation();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await reset.mutateAsync({ email, otp, password, confirmPassword });
      navigate("/login", { state: { message: "Password reset successfully. Log in again." } });
    } catch (err) {
      setError(getApiErrorMessage(err, "Password reset failed"));
    }
  }

  return (
    <section className="card auth-card">
      <h1>Reset password</h1>
      <FormError message={error} />
      <form onSubmit={submit}>
        <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <label>6-digit OTP<input inputMode="numeric" pattern="[0-9]{6}" value={otp} onChange={(event) => setOtp(event.target.value)} required /></label>
        <label>New password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} required /></label>
        <label>Confirm password<input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={8} required /></label>
        <button className="primary-button" type="submit" disabled={reset.isPending}>
          {reset.isPending ? "Resetting..." : "Reset password"}
        </button>
      </form>
      <p className="form-footer"><Link to="/login">Back to login</Link></p>
    </section>
  );
}
