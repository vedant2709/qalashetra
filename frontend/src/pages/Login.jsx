import { useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

const destFor = (role) =>
  role === "admin" ? "/admin" : role === "artist" ? "/artist" : "/book";

export default function Login() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next"); // e.g. "/book" when resuming a booking
  const [mode, setMode] = useState("login");
  const [role, setRole] = useState("client");
  const [form, setForm] = useState({ name: "", email: "", password: "", phone: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (mode === "register" && !/^(\+?91)?[6-9]\d{9}$/.test(form.phone.replace(/[\s-]/g, ""))) {
      setError("Enter a valid 10-digit mobile number");
      return;
    }
    setBusy(true);
    try {
      const u =
        mode === "login"
          ? await login({ email: form.email, password: form.password })
          : await register({ ...form, role });
      // Honour ?next= for clients resuming a booking; artists/admins go to their home.
      navigate(next && u.role === "client" ? next : destFor(u.role));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid place-items-center px-margin bg-surface">
      <div className="w-full max-w-sm bg-surface-container-lowest rounded-3xl shadow-[0_12px_40px_-8px_rgba(10,41,71,0.12)] border border-outline-variant/40 p-8">
        <Link to="/" className="font-headline-sm text-headline-sm text-primary tracking-tight">
          Qalashetra
        </Link>

        <h1 className="font-headline-md text-headline-md text-primary mt-6">
          {mode === "login" ? "Welcome back" : "Create your account"}
        </h1>
        <p className="font-body-sm text-body-sm text-on-surface-variant mb-6">
          {mode === "login" ? "Log in to continue." : "Let's get you set up on Qalashetra."}
        </p>

        <form onSubmit={submit} className="space-y-3">
          {mode === "register" && (
            <div className="grid grid-cols-2 gap-2 mb-1">
              <RoleButton active={role === "client"} onClick={() => setRole("client")} icon="celebration" label="I'm hosting" />
              <RoleButton active={role === "artist"} onClick={() => setRole("artist")} icon="palette" label="I'm an artist" />
            </div>
          )}
          {mode === "register" && (
            <input className="input" placeholder="Full name" value={form.name} onChange={set("name")} required />
          )}
          {mode === "register" && (
            <input className="input" type="tel" inputMode="tel" placeholder="Mobile number" value={form.phone} onChange={set("phone")} required />
          )}
          <input className="input" type="email" placeholder="Email" value={form.email} onChange={set("email")} required />
          <input className="input" type="password" placeholder="Password (min 6 chars)" value={form.password} onChange={set("password")} required minLength={6} />
          {error && (
            <div className="text-body-sm text-on-error-container bg-error-container rounded-xl px-3 py-2">{error}</div>
          )}
          <button disabled={busy} className="btn-primary w-full py-3">
            {busy ? "Please wait…" : mode === "login" ? "Log in" : "Sign up"}
          </button>
        </form>

        <button
          onClick={() => {
            setMode(mode === "login" ? "register" : "login");
            setError("");
          }}
          className="mt-5 text-label-md font-label-md text-secondary hover:text-primary transition-colors cursor-pointer"
        >
          {mode === "login" ? "New here? Create an account" : "Already have an account? Log in"}
        </button>
      </div>
    </div>
  );
}

function RoleButton({ active, onClick, icon, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center gap-1 rounded-xl border py-3 text-label-md font-label-md cursor-pointer transition ${
        active
          ? "border-secondary bg-secondary/10 text-secondary"
          : "border-outline-variant/60 text-on-surface-variant"
      }`}
    >
      <span className="material-symbols-outlined text-[22px]">{icon}</span>
      {label}
    </button>
  );
}
