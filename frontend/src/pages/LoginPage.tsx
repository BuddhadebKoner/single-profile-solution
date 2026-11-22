import { type FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useLoginMutation } from "@/features/auth/api/auth.mutations";
import { useAuth } from "@/context/use-auth";
import { getApiErrorMessage } from "@/lib/api-error";
import { FormError } from "@/components/FormError";
import { FormSuccess } from "@/components/FormSuccess";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { setSession } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const login = useLoginMutation();
  const locationMessage =
    typeof location.state === "object" && location.state
      ? String((location.state as { message?: string }).message || "")
      : "";

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      const result = await login.mutateAsync({ email, password });
      setSession(result.token, result.user);
      navigate("/profile", { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, "Login failed"));
    }
  }

  return (
    <section className="card auth-card">
      <h1>Welcome back</h1>
      <FormSuccess message={locationMessage || null} />
      <FormError message={error} />
      <form onSubmit={submit}>
        <label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
        <button className="primary-button" type="submit" disabled={login.isPending}>
          {login.isPending ? "Signing in..." : "Log in"}
        </button>
      </form>
      <p className="form-footer"><Link to="/forgot-password">Forgot password?</Link></p>
      <p className="form-footer">No account? <Link to="/register">Register</Link></p>
    </section>
  );
}
