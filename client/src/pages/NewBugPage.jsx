import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";

const initialForm = {
  projectId: "",
  title: "",
  description: "",
  errorMessage: "",
  stepsToReproduce: [""],
  expected: "",
  actual: "",
  environment: { os: "", browser: "", appVersion: "" }
};

export default function NewBugPage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [similar, setSimilar] = useState([]);
  const [checked, setChecked] = useState(false);
  const [checking, setChecking] = useState(false);
  const [similarError, setSimilarError] = useState("");

  useEffect(() => {
    api.get("/projects").then((response) => setProjects(response.data.data)).catch((error) => setError(error.response?.data?.error?.message || "Unable to load projects"));
  }, []);

  async function submit(event) {
    event.preventDefault();
    setError("");
    try {
      const response = await api.post("/bugs", {
        ...form,
        stepsToReproduce: form.stepsToReproduce.filter((step) => step.trim())
      });
      navigate(`/bugs/${response.data.data.id || response.data.data._id}`);
    } catch (error) {
      setError(error.response?.data?.error?.message || "Unable to report bug");
    }
  }

  async function checkDuplicates() {
    setChecking(true);
    setSimilarError("");
    try {
      const response = await api.post("/bugs/check-duplicates", {
        ...form,
        stepsToReproduce: form.stepsToReproduce.filter((step) => step.trim())
      });
      setSimilar(response.data.data);
      setChecked(true);
    } catch (requestError) {
      setSimilarError(requestError.response?.data?.error?.message || "Unable to check similar reports");
    } finally {
      setChecking(false);
    }
  }

  function setField(field, value) {
    setSimilar([]);
    setChecked(false);
    setSimilarError("");
    setForm((current) => ({ ...current, [field]: value }));
  }

  function setEnvironmentField(field, value) {
    setSimilar([]);
    setChecked(false);
    setSimilarError("");
    setForm((current) => ({ ...current, environment: { ...current.environment, [field]: value } }));
  }

  return (
    <main className="page">
      <h1>Report a bug</h1>
      {error && <p className="error" role="alert">{error}</p>}
      <form className="bug-form" onSubmit={submit}>
        <label>Project
          <select value={form.projectId} onChange={(event) => setField("projectId", event.target.value)} required>
            <option value="">Select project</option>
            {projects.map((project) => <option key={project.id || project._id} value={project.id || project._id}>{project.key} - {project.name}</option>)}
          </select>
        </label>
        <label>Title<input value={form.title} onChange={(event) => setField("title", event.target.value)} required minLength={3} /></label>
        <label>Description<textarea value={form.description} onChange={(event) => setField("description", event.target.value)} required minLength={10} /></label>
        <label>Error message or stack trace<textarea value={form.errorMessage} onChange={(event) => setField("errorMessage", event.target.value)} /></label>
        <label>Steps to reproduce<textarea value={form.stepsToReproduce.join("\n")} onChange={(event) => setField("stepsToReproduce", event.target.value.split("\n"))} /></label>
        <label>Expected<textarea value={form.expected} onChange={(event) => setField("expected", event.target.value)} /></label>
        <label>Actual<textarea value={form.actual} onChange={(event) => setField("actual", event.target.value)} /></label>
        <fieldset>
          <legend>Environment</legend>
          {["os", "browser", "appVersion"].map((field) => (
            <label key={field}>{field === "appVersion" ? "App version" : field.toUpperCase()}
              <input value={form.environment[field]} onChange={(event) => setEnvironmentField(field, event.target.value)} />
            </label>
          ))}
        </fieldset>
        <button type="button" onClick={checkDuplicates} disabled={checking || !form.projectId || form.title.trim().length < 3 || form.description.trim().length < 10}>
          {checking ? "Checking..." : "Check similar reports"}
        </button>
        {similarError && <p className="error" role="alert">{similarError}</p>}
        {similar.length > 0 && <section className="card" aria-label="Similar reports">
          <h2>Similar reports</h2>
          {similar.map((item) => <article key={item.bug.id}>
            <a href={`/bugs/${item.bug.id}`}>{item.bug.key} - {item.bug.title}</a>
            <p>{item.band === "likely_duplicate" ? "Likely duplicate" : "Related"} · similarity score {Math.round(item.score * 100)}%</p>
          </article>)}
        </section>}
        {checked && similar.length === 0 && <p>No similar reports found.</p>}
        <button type="submit">Submit bug</button>
      </form>
    </main>
  );
}
