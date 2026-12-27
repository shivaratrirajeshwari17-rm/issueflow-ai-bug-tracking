import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/useAuth";

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.get("/analytics/summary").then((response) => {
      if (active) setSummary(response.data.data);
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.error?.message || "Unable to load workspace summary");
    });
    return () => { active = false; };
  }, []);

  return (
    <main className="page">
      <h1>Dashboard</h1>
      <p>Signed in as {user?.name} ({user?.role}).</p>
      {error && <p className="error" role="alert">{error}</p>}
      {summary && <div className="metric-grid" aria-label="Workspace summary">
        <article className="metric-card"><span>Total bugs</span><strong>{summary.total}</strong></article>
        <article className="metric-card"><span>Open</span><strong>{summary.open}</strong></article>
        <article className="metric-card"><span>Resolved</span><strong>{summary.resolved}</strong></article>
        <article className="metric-card"><span>Duplicates</span><strong>{summary.duplicates}</strong></article>
      </div>}
      <section className="card">
        <h2>Workspace overview</h2>
        <p>Summary figures are scoped to projects you can access.</p>
        <Link to="/analytics">View analytics</Link>
      </section>
    </main>
  );
}
