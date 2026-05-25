export default function DashboardPage() {
  return (
    <main style={{ maxWidth: 720, margin: "64px auto", fontFamily: "system-ui, sans-serif" }}>
      <h1>Dashboard</h1>
      <p>This route is protected by middleware.</p>
    </main>
  );
}
