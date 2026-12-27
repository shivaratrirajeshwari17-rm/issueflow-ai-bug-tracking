import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/useAuth";

export default function BugDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [bug, setBug] = useState(null);
  const [comments, setComments] = useState([]);
  const [activities, setActivities] = useState([]);
  const [similar, setSimilar] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [similarError, setSimilarError] = useState("");
  const [recommendationError, setRecommendationError] = useState("");

  async function loadSimilar() {
    try {
      const response = await api.get(`/bugs/${id}/similar`);
      setSimilar(response.data.data);
      setSimilarError("");
    } catch (requestError) {
      setSimilarError(requestError.response?.data?.error?.message || "Unable to load similar reports");
    }
  }

  async function loadRecommendations() {
    try {
      const response = await api.get(`/bugs/${id}/recommendations`);
      setRecommendations(response.data.data.recommendations);
      setRecommendationError("");
    } catch (requestError) {
      setRecommendationError(requestError.response?.data?.error?.message || "Unable to load developer recommendations");
    }
  }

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
      await Promise.all([loadSimilar(), loadRecommendations()]);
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
      api.get(`/bugs/${id}/similar`).then((similarResponse) => {
        if (active) setSimilar(similarResponse.data.data);
      }).catch((requestError) => {
        if (active) setSimilarError(requestError.response?.data?.error?.message || "Unable to load similar reports");
      });
      api.get(`/bugs/${id}/recommendations`).then((recommendationResponse) => {
        if (active) setRecommendations(recommendationResponse.data.data.recommendations);
      }).catch((requestError) => {
        if (active) setRecommendationError(requestError.response?.data?.error?.message || "Unable to load developer recommendations");
      });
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

  async function decideDuplicate(candidateId, decision) {
    try {
      await api.post(`/bugs/${id}/duplicate-decision`, { candidateId, decision });
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to save duplicate decision");
    }
  }

  async function assignDeveloper(developerId) {
    try {
      await api.post(`/bugs/${id}/assign`, { assigneeId: developerId });
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Unable to assign developer");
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
      <section className="card" aria-label="Developer recommendations">
        <h2>Recommended developers</h2>
        <p>Explainable ranking score, not a probability.</p>
        {recommendationError && <p className="error" role="alert">{recommendationError}</p>}
        {recommendations.map((item) => <article key={item.developer.id}>
          <strong>{item.developer.name}</strong>
          <p>Rank score: {Math.round(item.score * 100)}%</p>
          <p>Skill: {Math.round(item.factors.skillMatch * 100)}% · History: {Math.round(item.factors.historySimilarity * 100)}% · Category experience: {Math.round(item.factors.categoryExperience * 100)}% · Workload: {Math.round(item.factors.workloadRatio * 100)}%</p>
          <p>{item.reason}</p>
          {["Admin", "Manager"].includes(user.role) && ["open", "triaged", "reopened", "assigned"].includes(bug.status) &&
            <button type="button" onClick={() => assignDeveloper(item.developer.id)}>Assign</button>}
        </article>)}
        {!recommendationError && recommendations.length === 0 && <p>No eligible available developers.</p>}
      </section>
      <section className="card" aria-label="Similar reports">
        <h2>Similar reports</h2>
        <p>Similarity scores are retrieval signals, not probabilities.</p>
        {similarError && <p className="error" role="alert">{similarError}</p>}
        {similar.map((item) => <article key={item.bug.id}>
          <Link to={`/bugs/${item.bug.id}`}>{item.bug.key} - {item.bug.title}</Link>
          <p>{item.band === "likely_duplicate" ? "Likely duplicate" : "Related"} · similarity score {Math.round(item.score * 100)}%</p>
          <p>Semantic: {Math.round(item.scores.semantic * 100)}% · Lexical: {Math.round(item.scores.lexical * 100)}%</p>
          {item.sharedErrorTerms.length > 0 && <p>Shared error terms: {item.sharedErrorTerms.join(", ")}</p>}
          {item.reviewDecision && <p>Previously reviewed: {item.reviewDecision === "duplicate" ? "duplicate" : "not a duplicate"}</p>}
          {["Admin", "Manager"].includes(user.role) && !["duplicate", "rejected"].includes(bug.status) && <div>
            <button type="button" onClick={() => decideDuplicate(item.bug.id, "duplicate")}>Mark duplicate</button>
            <button type="button" onClick={() => decideDuplicate(item.bug.id, "not_duplicate")}>Not a duplicate</button>
          </div>}
        </article>)}
        {!similarError && similar.length === 0 && <p>No similar reports found.</p>}
      </section>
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
