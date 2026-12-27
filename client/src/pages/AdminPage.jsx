import { useEffect, useState } from "react";
import { api } from "../api/client";

export default function AdminPage() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/users").then((response) => setUsers(response.data.data)).catch((error) => setError(error.response?.data?.error?.message || "Unable to load users"));
  }, []);

  return (
    <main className="page">
      <h1>Administration</h1>
      {error && <p className="error" role="alert">{error}</p>}
      <ul>{users.map((user) => <li key={user.id}>{user.name} - {user.role}</li>)}</ul>
    </main>
  );
}
