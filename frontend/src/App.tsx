import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./lib/auth";
import ProtectedRoute from "./components/ProtectedRoute";
import PublicLayout from "./components/PublicLayout";
import AppLayout from "./components/AppLayout";
import { ToastProvider } from "./components/ui/Toast";

import LandingPage from "./pages/LandingPage";
import PrivacyPage from "./pages/PrivacyPage";
import AuthLayout from "./components/auth/AuthLayout";
import ErrorBoundary from "./components/ErrorBoundary";
import TermsPage from "./pages/TermsPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";

import DashboardPage from "./pages/DashboardPage";
import ProjectsPage from "./pages/ProjectsPage";
import ProjectDetailPage from "./pages/ProjectDetailPage";
import UploadPage from "./pages/UploadPage";
import JobStatusPage from "./pages/JobStatusPage";
import WorkspacePage from "./pages/WorkspacePage";
import ExportPage from "./pages/ExportPage";
import BillingPage from "./pages/BillingPage";
import HelpPage from "./pages/HelpPage";
import SettingsPage from "./pages/SettingsPage";

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <ErrorBoundary>
        <Routes>
          {/* Marketing homepage — owns its Navbar/Footer */}
          <Route path="/" element={<LandingPage />} />

          {/* Public — standalone pages with minimal chrome */}
          <Route element={<PublicLayout />}>
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route element={<AuthLayout />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>
            <Route path="/signup" element={<RegisterPage />} />
          </Route>

          {/* App route aliases */}
          <Route path="/app" element={<Navigate to="/dashboard" replace />} />
          <Route path="/history" element={<Navigate to="/export" replace />} />

          {/* Authenticated */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/projects" element={<ProjectsPage />} />
              <Route path="/projects/:projectId" element={<ProjectDetailPage />} />
              <Route path="/upload" element={<UploadPage />} />
              <Route path="/jobs/:jobId" element={<JobStatusPage />} />
              <Route path="/workspace/:jobId" element={<WorkspacePage />} />
              <Route path="/export" element={<ExportPage />} />
              <Route path="/billing" element={<BillingPage />} />
              <Route path="/help" element={<HelpPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </ErrorBoundary>
      </ToastProvider>
    </AuthProvider>
  );
}
