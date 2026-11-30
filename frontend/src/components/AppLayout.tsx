import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/use-auth";
import { queryClient } from "@/config/query-client";
import { queryKeys } from "@/lib/query-keys";
import { useQuery } from "@tanstack/react-query";
import { companyService } from "@/services/company.service";

export function AppLayout() {
  const { user, clearSession, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const adminAccess = useQuery({
    queryKey: queryKeys.companies.adminAccess(),
    queryFn: companyService.getAdminAccess,
    enabled: isAuthenticated,
  });

  function logout() {
    clearSession();
    queryClient.removeQueries({ queryKey: queryKeys.users.all });
    navigate("/login", { replace: true });
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <NavLink className="brand" to="/">
          Single Profile
        </NavLink>
        <nav>
          {isAuthenticated ? (
            <>
              <NavLink to="/profile">Profile</NavLink>
              <NavLink to="/job-finder">Job Finder</NavLink>
              <NavLink to="/settings">Settings</NavLink>
              {adminAccess.data?.isAdmin ? (
                <>
                  <NavLink to="/admin">Admin</NavLink>
                  <NavLink to="/admin/job-finder">Job Finder monitor</NavLink>
                </>
              ) : null}
              <button type="button" className="link-button" onClick={logout}>
                Log out
              </button>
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
