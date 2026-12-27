import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/useAuth";

export default function BugDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [bug, setBug] = useState(null);
  const [comments, setComments] = useState([]);
  const [activities, setActivities] = useState([]);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");

  async function load() {
    try {
      const [bugResponse, commentsResponse, activitiesResponse] = await Promise.all([
        api.get(`/bugs/${id}`),
        api.get(`/bugs/${id}/comments`),
        api.get(`/bugs/${id}/activity`)
      ]);
      setBug(bugResponse.data.data);
      setComments(commentsResponse.data.data);
      setActivities(activitiesResponse.data.data);
    } catch (error) {
      setError(error.response?.data?.error?.message || "Unable to load bug");
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get(`/bugs/${id}`),
      api.get(`/bugs/${id}/comments`),
      api.get(`/bugs/${id}/activity`)
    ]).then(([bugResponse, commentsResponse, activitiesResponse]) => {
      if (!active) return;
      setBug(bugResponse.data.data);
      setComments(commentsResponse.data.data);
      setActivities(activitiesResponse.data.data);
    }).catch((error) => {
      if (active) setError(error.response?.data?.error?.message || "Unable to load bug");
    });
    return () => { active = false; };
  }, [id]);

  async function transition(status) {
    try {
      await api.post(`/bugs/${id}/transition`, { status });
      await load();
    } catch (error) {
      setError(error.response?.data?.error?.message || "Transition failed");
    }
  }

  async function addComment(event) {
    event.preventDefault();
    try {
      await api.post(`/bugs/${id}/comments`, { body: comment });
      setComment("");
      await load();
    } catch (error) {
      setError(error.response?.data?.error?.message || "Unable to add comment");
    }
  }

  if (!bug) return <main className="page">{error ? <p className="error" role="alert">{error}</p> : <p>Loading bug...</p>}</main>;

  const isAssignedDeveloper = bug.assigneeId && String(bug.assigneeId.id || bug.assigneeId._id || bug.assigneeId) === String(user.id);
  const actions = [];
  if (["Admin", "Manager"].includes(user.role) && bug.status === "open") actions.push(["triaged", "Triage"]);
  if (isAssignedDeveloper && bug.status === "assigned") actions.push(["in_progress", "Start"]);
  if (isAssignedDeveloper && bug.status === "in_progress") actions.push(["in_review", "Submit for review"]);
  if (isAssignedDeveloper && bug.status === "in_review") actions.push(["resolved", "Resolve"]);
  if (["Admin", "Manager", "Reporter"].includes(user.role) && bug.status === "resolved") actions.push(["closed", "Close"]);

  return (
    <main className="page">
      <h1>{bug.key} - {bug.title}</h1>
      {error && <p className="error" role="alert">{error}</p>}
      <p>Status: <strong>{bug.status}</strong></p>
      <section className="card">
        <h2>AI suggestion</h2>
        <p>Status: <strong>{bug.ai?.status || "pending"}</strong></p>
        {bug.ai?.status === "failed" && <button type="button" onClick={async () => { try { await api.post(`/bugs/${id}/analyze`); await load(); } catch (error) { setError(error.response?.data?.error?.message || "Unable to re-analyze"); } }}>Re-analyze</button>}
        {bug.ai?.category && <p>Category: {bug.ai.category} ({Math.round((bug.ai.confidences?.category || 0) * 100)}%)</p>}
        {bug.ai?.severity && <p>Severity: {bug.ai.severity} ({Math.round((bug.ai.confidences?.severity || 0) * 100)}%)</p>}
        {bug.ai?.priority && <p>Priority: {bug.ai.priority} (rule-based)</p>}
        {bug.ai?.modelVersions?.category && <p>Model: {bug.ai.modelVersions.category}</p>}
      </section>
      <p>{bug.description}</p>
      {bug.errorMessage && <pre>{bug.errorMessage}</pre>}
      {actions.map(([status, label]) => <button key={status} type="button" onClick={() => transition(status)}>{label}</button>)}
      <section>
        <h2>Comments</h2>
        {comments.map((item) => <article key={item.id || item._id}><strong>{item.authorId?.name || "User"}</strong><p>{item.body}</p></article>)}
        <form onSubmit={addComment}>
          <label>Comment<textarea value={comment} onChange={(event) => setComment(event.target.value)} required /></label>
          <button type="submit">Add comment</button>
        </form>
      </section>
      <section>
        <h2>Activity</h2>
        {activities.map((item) => <p key={item.id || item._id}>{item.actorId?.name || "User"}: {item.action} {item.from ? `${item.from} -> ${item.to}` : ""}</p>)}
      </section>
    </main>
  );
}
