import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setError("");
    try {
      await login(form.email, form.password);
      navigate("/");
    } catch (error) {
      setError(error.response?.data?.error?.message || "Unable to sign in");
    }
  }

  return (
    <main className="auth-page">
      <form className="card" onSubmit={submit}>
        <h1>Sign in</h1>
        {error && <p className="error" role="alert">{error}</p>}
        <label>Email<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required /></label>
        <label>Password<input type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required /></label>
        <button type="submit">Sign in</button>
        <p>New reporter? <Link to="/register">Create an account</Link></p>
      </form>
    </main>
  );
}
