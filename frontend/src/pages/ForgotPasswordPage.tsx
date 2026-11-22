import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForgotPasswordMutation } from "@/features/auth/api/auth.mutations";
import { getApiErrorMessage } from "@/lib/api-error";
import { FormError } from "@/components/FormError";
import { FormSuccess } from "@/components/FormSuccess";

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const forgot = useForgotPasswordMutation();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      const result = await forgot.mutateAsync({ email });
      setSuccess(result.message);
      navigate("/reset-password", { state: { email } });
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not request a reset"));
    }
  }

  return (
    <section className="card auth-card">
      <h1>Forgot password</h1>
      <FormError message={error} />
      <FormSuccess message={success} />
      <form onSubmit={submit}>
        <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <button className="primary-button" type="submit" disabled={forgot.isPending}>
          {forgot.isPending ? "Sending..." : "Send reset OTP"}
        </button>
      </form>
      <p className="form-footer"><Link to="/login">Back to login</Link></p>
    </section>
  );
}
