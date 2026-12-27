import { useEffect, useState } from "react";
import { api } from "../api/client";

export default function TeamsPage() {
  const [teams, setTeams] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/teams").then((response) => setTeams(response.data.data)).catch((error) => setError(error.response?.data?.error?.message || "Unable to load teams"));
  }, []);

  return (
    <main className="page">
      <h1>Teams</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {teams.length === 0 ? <p>No teams available.</p> : <ul>{teams.map((team) => <li key={team.id || team._id}>{team.name}</li>)}</ul>}
    </main>
  );
}
