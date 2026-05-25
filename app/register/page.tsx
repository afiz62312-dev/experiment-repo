import { RegisterForm } from "@/app/register/register-form";

export default function RegisterPage() {
  return (
    <main style={{ maxWidth: 420, margin: "64px auto", fontFamily: "system-ui, sans-serif" }}>
      <h1>Create account</h1>
      <RegisterForm />
    </main>
  );
}
