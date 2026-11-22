import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useRegisterMutation } from "@/features/auth/api/auth.mutations";
import { getApiErrorMessage } from "@/lib/api-error";
import { FormError } from "@/components/FormError";

export function RegisterPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const register = useRegisterMutation();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await register.mutateAsync({ name, email, password });
      navigate("/verify-email", { state: { email } });
    } catch (err) {
      setError(getApiErrorMessage(err, "Registration failed"));
    }
  }

  return (
    <section className="card auth-card">
      <h1>Create account</h1>
      <p className="subtitle">Register and verify your email before signing in.</p>
      <FormError message={error} />
      <form onSubmit={submit}>
        <label>Name<input value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={50} required /></label>
        <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} required /></label>
        <button className="primary-button" type="submit" disabled={register.isPending}>
          {register.isPending ? "Creating account..." : "Register"}
        </button>
      </form>
      <p className="form-footer">Already registered? <Link to="/login">Log in</Link></p>
    </section>
  );
}
