import { Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { useAuth } from "@/context/use-auth";
import { LoginPage } from "@/pages/LoginPage";
import { RegisterPage } from "@/pages/RegisterPage";
import { VerifyEmailPage } from "@/pages/VerifyEmailPage";
import { ForgotPasswordPage } from "@/pages/ForgotPasswordPage";
import { ResetPasswordPage } from "@/pages/ResetPasswordPage";
import { ProfilePage } from "@/pages/ProfilePage";
import { SettingsPage } from "@/pages/SettingsPage";
import { ResumePreviewPage } from "@/pages/ResumePreviewPage";
import { AdminPage } from "@/pages/AdminPage";
import { JobFinderPage } from "@/pages/JobFinderPage";
import { AdminJobFinderPage } from "@/pages/AdminJobFinderPage";

function App() {
  const { isAuthenticated } = useAuth();

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route
          path="/"
          element={
            <Navigate to={isAuthenticated ? "/profile" : "/login"} replace />
          }
        />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/job-finder" element={<JobFinderPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/resume-preview" element={<ResumePreviewPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin/job-finder" element={<AdminJobFinderPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default App;
