import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/use-auth";
import { queryClient } from "@/config/query-client";
import { queryKeys } from "@/lib/query-keys";

export function AppLayout() {
  const { user, clearSession, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  function logout() {
    clearSession();
    queryClient.removeQueries({ queryKey: queryKeys.users.all });
    navigate("/login", { replace: true });
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <NavLink className="brand" to="/">Single Profile</NavLink>
        <nav>
          {isAuthenticated ? (
            <>
              <NavLink to="/profile">Profile</NavLink>
              <NavLink to="/settings">Settings</NavLink>
              <button type="button" className="link-button" onClick={logout}>Log out</button>
            </>
          ) : (
            <>
              <NavLink to="/login">Log in</NavLink>
              <NavLink to="/register">Register</NavLink>
            </>
          )}
        </nav>
      </header>
      <main className="page">
        {isAuthenticated && user ? (
          <div className="session-label">Signed in as {user.email}</div>
        ) : null}
        <Outlet />
      </main>
    </div>
  );
}
