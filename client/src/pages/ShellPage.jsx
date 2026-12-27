import { Link, Outlet } from "react-router-dom";
import { useAuth } from "../context/useAuth";

export default function ShellPage() {
  const { user, logout } = useAuth();
  return (
    <>
      <header className="app-header">
        <Link className="brand" to="/">IssueFlow</Link>
        <nav aria-label="Primary">
          <Link to="/bugs">Bugs</Link>
          <Link to="/teams">Teams</Link>
          <Link to="/projects">Projects</Link>
          <Link to="/analytics">Analytics</Link>
          {["Admin", "Manager"].includes(user?.role) && <Link to="/admin">Admin</Link>}
        </nav>
        <button type="button" onClick={logout}>Sign out</button>
      </header>
      <Outlet />
    </>
  );
}
