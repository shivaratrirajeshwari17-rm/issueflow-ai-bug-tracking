import { useAuth } from "../context/useAuth";

export default function DashboardPage() {
  const { user } = useAuth();
  return (
    <main className="page">
      <h1>Dashboard</h1>
      <p>Signed in as {user?.name} ({user?.role}).</p>
      <section className="card">
        <h2>Workspace overview</h2>
        <p>Teams and projects become available in Phase 3.</p>
      </section>
    </main>
  );
}
