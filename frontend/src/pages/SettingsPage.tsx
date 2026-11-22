import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/use-auth";
import { useChangePasswordMutation } from "@/features/users/api/user.mutations";
import { queryClient } from "@/config/query-client";
import { queryKeys } from "@/lib/query-keys";
import { getApiErrorMessage } from "@/lib/api-error";
import { FormError } from "@/components/FormError";

export function SettingsPage() {
  const navigate = useNavigate();
  const auth = useAuth();
  const changePassword = useChangePasswordMutation();
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function updatePassword(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await changePassword.mutateAsync({
        currentPassword,
        password,
        confirmPassword,
      });
      auth.clearSession();
      await queryClient.removeQueries({ queryKey: queryKeys.users.all });
      navigate("/login", {
        replace: true,
        state: { message: "Password changed successfully. Log in with your new password." },
      });
    } catch (err) {
      setError(getApiErrorMessage(err, "Password change failed"));
    }
  }

  return (
    <div className="settings-layout">
      <section className="profile-card">
        <div className="profile-card-header">
          <h1>Settings</h1>
        </div>
        <FormError message={error} />
        <h2>Change password</h2>
        <p className="empty-text">
          Changing your password will sign out your current session.
        </p>
        <form className="profile-form" onSubmit={updatePassword}>
          <label>
            Current password
            <input
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
            />
          </label>
          <label>
            New password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={8}
              required
            />
          </label>
          <label>
            Confirm new password
            <input
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              minLength={8}
              required
            />
          </label>
          <button
            className="primary-button"
            type="submit"
            disabled={changePassword.isPending}
          >
            {changePassword.isPending ? "Changing..." : "Change password"}
          </button>
        </form>
      </section>
    </div>
  );
}
