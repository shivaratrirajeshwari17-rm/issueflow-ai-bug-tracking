import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthProvider";
import ProtectedRoute from "./components/ProtectedRoute";
import ShellPage from "./pages/ShellPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DashboardPage from "./pages/DashboardPage";
import TeamsPage from "./pages/TeamsPage";
import ProjectsPage from "./pages/ProjectsPage";
import AdminPage from "./pages/AdminPage";
import ErrorPage from "./pages/ErrorPage";
import BugsPage from "./pages/BugsPage";
import NewBugPage from "./pages/NewBugPage";
import BugDetailPage from "./pages/BugDetailPage";

const AnalyticsPage = lazy(() => import("./pages/AnalyticsPage"));

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<ShellPage />}>
              <Route index element={<DashboardPage />} />
              <Route path="/bugs" element={<BugsPage />} />
              <Route path="/bugs/new" element={<NewBugPage />} />
              <Route path="/bugs/:id" element={<BugDetailPage />} />
              <Route path="/teams" element={<TeamsPage />} />
              <Route path="/projects" element={<ProjectsPage />} />
              <Route path="/analytics" element={<Suspense fallback={<main className="page"><p>Loading analytics...</p></main>}><AnalyticsPage /></Suspense>} />
              <Route element={<ProtectedRoute roles={["Admin", "Manager"]} />}>
                <Route path="/admin" element={<AdminPage />} />
              </Route>
            </Route>
          </Route>
          <Route path="/403" element={<ErrorPage code="403" />} />
          <Route path="*" element={<ErrorPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
