export default function ErrorPage({ code = "404" }) {
  return (
    <main className="page">
      <h1>{code}</h1>
      <p>{code === "403" ? "You do not have permission to view this page." : "Page not found."}</p>
    </main>
  );
}
