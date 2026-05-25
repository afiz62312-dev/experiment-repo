export default function HomePage() {
  return (
    <main style={{ maxWidth: 720, margin: "64px auto", fontFamily: "system-ui, sans-serif" }}>
      <h1>Next.js Scalable Auth</h1>
      <p>Use the browser pages to create an account or sign in.</p>
      <p>
        <a href="/register">Create account</a> | <a href="/login">Sign in</a>
      </p>
    </main>
  );
}
