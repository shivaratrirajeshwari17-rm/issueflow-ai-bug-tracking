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

  function setField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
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
              <input value={form.environment[field]} onChange={(event) => setForm((current) => ({ ...current, environment: { ...current.environment, [field]: event.target.value } }))} />
            </label>
          ))}
        </fieldset>
        <button type="submit">Submit bug</button>
      </form>
    </main>
  );
}
