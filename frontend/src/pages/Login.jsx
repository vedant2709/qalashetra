import { useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

// Where each role lands after auth when there's no ?next= to resume. Clients go
// home to enter the browse → services → details → book funnel; staff go to their area.
const destFor = (role) =>
  role === "admin" ? "/admin" : role === "artist" ? "/artist" : "/";

const TRUST = [
  ["verified", "Verified artists"],
  ["currency_rupee", "Fixed, transparent pricing"],
  ["workspace_premium", "Arrival guarantee"],
];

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
  const [showPassword, setShowPassword] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const switchMode = (m) => {
    setMode(m);
    setError("");
  };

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
      // New registrations are unverified → send them to the verify screen first,
      // carrying ?next= so they continue where they intended after verifying.
      if (mode === "register") {
        navigate(`/verify-email${next ? `?next=${encodeURIComponent(next)}` : ""}`);
        return;
      }
      // Login: honour ?next= for clients resuming a booking; else role home.
      navigate(next && u.role === "client" ? next : destFor(u.role));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-surface">
      {/* Brand panel — desktop only */}
      <div className="hidden lg:block relative overflow-hidden">
        <img
          src="https://picsum.photos/seed/qala-auth/1200/1600"
          alt="Live event artistry"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-primary/95 via-primary/85 to-primary/70" />
        <div className="relative z-10 h-full flex flex-col justify-between p-12 text-surface">
          <Link to="/" className="font-headline-sm text-headline-sm text-surface tracking-tight">
            Qalashetra
          </Link>

          <div className="max-w-md">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface/10 border border-surface/20 backdrop-blur-sm text-surface text-label-sm font-label-sm mb-5">
              <span className="material-symbols-outlined text-secondary-fixed text-[16px]">auto_awesome</span>
              India's premier event artist collective
            </span>
            <h2 className="font-headline-xl text-headline-xl text-surface leading-tight drop-shadow-sm">
              Art, live at your celebration.
            </h2>
            <p className="font-body-lg text-body-lg text-surface/85 mt-3 leading-relaxed">
              Handpicked caricature, doodle &amp; live-painting artists — trained in Fine Arts, booked in minutes.
            </p>
            <div className="flex flex-wrap gap-2 mt-6">
              {TRUST.map(([icon, label]) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface/10 border border-surface/20 backdrop-blur-sm text-surface text-label-sm font-label-sm"
                >
                  <span className="material-symbols-outlined text-secondary-fixed text-[16px]">{icon}</span>
                  {label}
                </span>
              ))}
            </div>
          </div>

          <span className="font-body-sm text-body-sm text-surface/60">
            © 2026 Qalashetra Luxury Arts.
          </span>
        </div>
      </div>

      {/* Form panel */}
      <div className="grid place-items-center px-margin py-10">
        <div className="w-full max-w-sm">
          <Link
            to="/"
            className="lg:hidden inline-block font-headline-sm text-headline-sm text-primary tracking-tight mb-6"
          >
            Qalashetra
          </Link>

          {/* Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-surface-container-high mb-6">
            <TabBtn active={mode === "login"} onClick={() => switchMode("login")}>
              Log in
            </TabBtn>
            <TabBtn active={mode === "register"} onClick={() => switchMode("register")}>
              Sign up
            </TabBtn>
          </div>

          <h1 className="font-headline-md text-headline-md text-primary">
            {mode === "login" ? "Welcome back" : "Create your account"}
          </h1>
          <p className="font-body-sm text-body-sm text-on-surface-variant mb-6">
            {mode === "login" ? "Log in to continue your booking." : "Let's get you set up on Qalashetra."}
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
            <div className="relative">
              <input
                className="input pr-11"
                type={showPassword ? "text" : "password"}
                placeholder="Password (min 6 chars)"
                value={form.password}
                onChange={set("password")}
                required
                minLength={6}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">{showPassword ? "visibility_off" : "visibility"}</span>
              </button>
            </div>
            {error && (
              <div className="text-body-sm text-on-error-container bg-error-container rounded-xl px-3 py-2">{error}</div>
            )}
            <button disabled={busy} className="btn-primary w-full py-3">
              {busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}
            </button>
          </form>

          <p className="mt-5 text-body-sm text-on-surface-variant">
            {mode === "login" ? "New to Qalashetra? " : "Already have an account? "}
            <button
              onClick={() => switchMode(mode === "login" ? "register" : "login")}
              className="text-secondary font-label-md hover:text-primary transition-colors cursor-pointer"
            >
              {mode === "login" ? "Create an account" : "Log in"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

function TabBtn({ active, children, ...props }) {
  return (
    <button
      type="button"
      {...props}
      className={`py-2.5 rounded-full text-label-md font-label-md transition cursor-pointer ${
        active ? "bg-surface-container-lowest text-primary shadow-sm" : "text-on-surface-variant hover:text-primary"
      }`}
    >
      {children}
    </button>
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
