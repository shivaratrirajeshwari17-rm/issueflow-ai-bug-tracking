import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { api } from "../api/client";

const CHART_COLORS = ["#2563eb", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#64748b"];

function DistributionChart({ title, data }) {
  return (
    <section className="card analytics-chart" aria-label={`${title} distribution`}>
      <h2>{title}</h2>
      {data.length === 0
        ? <p>No data in accessible projects.</p>
        : <ResponsiveContainer width="100%" height={280}>
          <BarChart data={data} layout="vertical" margin={{ left: 12, right: 12 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis type="number" allowDecimals={false} />
            <YAxis type="category" dataKey="label" width={120} />
            <Tooltip />
            <Bar dataKey="count" fill="#2563eb" />
          </BarChart>
        </ResponsiveContainer>}
    </section>
  );
}

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get("/analytics/summary"),
      api.get("/analytics/trends?days=30"),
      api.get("/analytics/distribution"),
      api.get("/analytics/workload")
    ]).then(([summary, trends, distribution, workload]) => {
      if (!active) return;
      setData({
        summary: summary.data.data,
        trends: trends.data.data,
        distribution: distribution.data.data,
        workload: workload.data.data
      });
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.error?.message || "Unable to load analytics");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  if (loading) return <main className="page"><p>Loading analytics...</p></main>;
  if (error) return <main className="page"><h1>Analytics</h1><p className="error" role="alert">{error}</p></main>;
  if (!data) return <main className="page"><p>No analytics data available.</p></main>;

  const workloadData = data.workload.developers.map((item) => ({
    name: item.developer.name,
    workloadPoints: item.workloadPoints,
    capacity: item.capacity,
    workloadRatio: item.workloadRatio
  }));
  const statusData = data.summary.byStatus;

  return (
    <main className="page analytics-page">
      <h1>Analytics</h1>
      <p>Counts include only projects you can access.</p>
      <div className="metric-grid" aria-label="Bug summary">
        <article className="metric-card"><span>Total bugs</span><strong>{data.summary.total}</strong></article>
        <article className="metric-card"><span>Open</span><strong>{data.summary.open}</strong></article>
        <article className="metric-card"><span>Resolved</span><strong>{data.summary.resolved}</strong></article>
        <article className="metric-card"><span>Duplicates</span><strong>{data.summary.duplicates}</strong></article>
      </div>

      <div className="analytics-grid">
        <section className="card analytics-chart analytics-chart-wide" aria-label="Bug creation and resolution trends">
          <h2>Created and resolved (last 30 days)</h2>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={data.trends} margin={{ left: 8, right: 16 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} minTickGap={24} />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="created" name="Created" stroke="#2563eb" />
              <Line type="monotone" dataKey="resolved" name="Resolved" stroke="#10b981" />
            </LineChart>
          </ResponsiveContainer>
        </section>

        <section className="card analytics-chart" aria-label="Bug status distribution">
          <h2>Status distribution</h2>
          {statusData.length === 0
            ? <p>No data in accessible projects.</p>
            : <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie data={statusData} dataKey="count" nameKey="label" outerRadius={100} label>
                  {statusData.map((item, index) => <Cell key={item.label} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>}
        </section>

        <DistributionChart title="Category" data={data.distribution.category} />
        <DistributionChart title="Severity" data={data.distribution.severity} />
        <DistributionChart title="Priority" data={data.distribution.priority} />

        <section className="card analytics-chart" aria-label="Developer workload">
          <h2>Developer workload</h2>
          <p>Active assigned bugs weighted by priority; capacity is shown for comparison.</p>
          {workloadData.length === 0
            ? <p>No developers in accessible teams.</p>
            : <ResponsiveContainer width="100%" height={280}>
              <BarChart data={workloadData} margin={{ left: 8, right: 12 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar dataKey="workloadPoints" name="Priority-weighted workload" fill="#f59e0b" />
                <Bar dataKey="capacity" name="Capacity" fill="#64748b" />
              </BarChart>
            </ResponsiveContainer>}
          <p>Unassigned active bugs: {data.workload.unassignedActiveBugs}</p>
        </section>
      </div>
    </main>
  );
}
