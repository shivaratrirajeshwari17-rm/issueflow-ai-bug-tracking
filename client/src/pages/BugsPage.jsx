import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api/client";

export default function BugsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [bugs, setBugs] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/bugs", { params: Object.fromEntries(searchParams) })
      .then((response) => setBugs(response.data.data))
      .catch((error) => setError(error.response?.data?.error?.message || "Unable to load bugs"));
  }, [searchParams]);

  function updateFilter(key, value) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next);
  }

  return (
    <main className="page">
      <div className="page-heading">
        <h1>Bugs</h1>
        <Link className="button" to="/bugs/new">Report bug</Link>
      </div>
      <div className="filter-bar">
        <label>Search<input value={searchParams.get("search") || ""} onChange={(event) => updateFilter("search", event.target.value)} /></label>
        <label>Status
          <select value={searchParams.get("status") || ""} onChange={(event) => updateFilter("status", event.target.value)}>
            <option value="">All</option>
            {["open", "triaged", "assigned", "in_progress", "in_review", "resolved", "closed", "reopened", "duplicate", "rejected"].map((status) => <option key={status}>{status}</option>)}
          </select>
        </label>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {bugs.length === 0 ? <p>No bugs match these filters.</p> : (
        <div className="table" role="table" aria-label="Bug list">
          {bugs.map((bug) => (
            <div className="table-row" role="row" key={bug.id || bug._id}>
              <Link role="link" to={`/bugs/${bug.id || bug._id}`}>{bug.key} - {bug.title}</Link>
              <span className="badge">{bug.status}</span>
              {bug.priority && <span className="badge">{bug.priority}</span>}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
