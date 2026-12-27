import { useEffect, useState } from "react";
import { api } from "../api/client";

export default function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/projects").then((response) => setProjects(response.data.data)).catch((error) => setError(error.response?.data?.error?.message || "Unable to load projects"));
  }, []);

  return (
    <main className="page">
      <h1>Projects</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {projects.length === 0 ? <p>No projects available.</p> : <ul>{projects.map((project) => <li key={project.id || project._id}>{project.key} - {project.name}</li>)}</ul>}
    </main>
  );
}
