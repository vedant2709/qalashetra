import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth/AuthContext";

// Stable shell (defined at module scope so the code input never remounts on
// re-render — otherwise it would lose focus on every keystroke).
function Shell({ children }) {
  return (
    <div className="min-h-screen grid place-items-center bg-surface px-margin">
      <div className="w-full max-w-md rounded-3xl bg-surface-container-lowest p-8 sm:p-10 text-center shadow-[0_8px_40px_rgba(10,41,71,0.08)] border border-outline-variant/40">
        {children}
      </div>
    </div>
  );
}

/**
 * Two jobs:
 *   1. /verify-email?token=<raw>   → auto-verify the link from the email.
 *   2. /verify-email  (no token)   → post-register screen: enter the 6-digit code,
 *      resend it, or skip for now (verification is a soft gate).
 */
export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const next = params.get("next"); // where to continue after verifying
  const { user, refresh } = useAuth();
  const navigate = useNavigate();

  const dest = next || (user?.role === "admin" ? "/admin" : user?.role === "artist" ? "/artist" : "/");

  // ---- Token link mode ----
  const [status, setStatus] = useState(token ? "verifying" : "idle");
  const [message, setMessage] = useState("");
  const ran = useRef(false); // guard React 18 StrictMode double-invoke

  useEffect(() => {
    if (!token || ran.current) return;
    ran.current = true;
    api
      .verifyEmail(token)
      .then(async () => {
        setStatus("success");
        await refresh();
      })
      .catch((err) => {
        setStatus("error");
        setMessage(err.message || "This verification link is invalid or has expired.");
      });
  }, [token, refresh]);

  // ---- Code entry mode ----
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [codeError, setCodeError] = useState("");
  const [resendState, setResendState] = useState("idle"); // idle | sending | sent | error

  const verifyCode = async () => {
    if (code.length !== 6) return;
    setVerifying(true);
    setCodeError("");
    try {
      await api.verifyEmailCode(code);
      await refresh();
      navigate(dest);
    } catch (err) {
      setCodeError(err.message || "Couldn't verify — check the code and try again.");
    } finally {
      setVerifying(false);
    }
  };

  const resend = async () => {
    setResendState("sending");
    try {
      await api.resendVerification();
      setResendState("sent");
    } catch {
      setResendState("error");
    }
  };

  // ===== Token link flow =====
  if (token) {
    if (status === "verifying") {
      return (
        <Shell>
          <div className="text-5xl mb-space-md animate-pulse">✉️</div>
          <h1 className="text-headline-sm font-headline-sm text-primary mb-2">Verifying your email…</h1>
          <p className="text-body-md text-on-surface-variant">One moment.</p>
        </Shell>
      );
    }
    if (status === "success") {
      return (
        <Shell>
          <div className="text-5xl mb-space-md">✅</div>
          <h1 className="text-headline-sm font-headline-sm text-primary mb-2">Email verified!</h1>
          <p className="text-body-md text-on-surface-variant mb-space-lg">
            You're all set. You can now book artists and check out.
          </p>
          <Link to={user ? dest : "/login"} className="inline-block rounded-full bg-primary px-6 py-3 text-label-lg font-label-lg text-on-primary">
            {user ? "Continue" : "Log in"}
          </Link>
        </Shell>
      );
    }
    return (
      <Shell>
        <div className="text-5xl mb-space-md">⚠️</div>
        <h1 className="text-headline-sm font-headline-sm text-primary mb-2">Verification failed</h1>
        <p className="text-body-md text-on-surface-variant mb-space-lg">{message}</p>
        {user ? (
          <button
            onClick={resend}
            disabled={resendState === "sending" || resendState === "sent"}
            className="rounded-full bg-primary px-6 py-3 text-label-lg font-label-lg text-on-primary disabled:opacity-60"
          >
            {resendState === "sent" ? "Sent 📬" : resendState === "sending" ? "Sending…" : "Resend verification email"}
          </button>
        ) : (
          <Link to="/login" className="inline-block rounded-full bg-primary px-6 py-3 text-label-lg font-label-lg text-on-primary">
            Log in to resend
          </Link>
        )}
      </Shell>
    );
  }

  // ===== No token =====
  if (!user) {
    return (
      <Shell>
        <div className="text-5xl mb-space-md">✉️</div>
        <h1 className="text-headline-sm font-headline-sm text-primary mb-2">Verify your email</h1>
        <p className="text-body-md text-on-surface-variant mb-space-lg">Log in to enter your verification code.</p>
        <Link to="/login" className="inline-block rounded-full bg-primary px-6 py-3 text-label-lg font-label-lg text-on-primary">
          Log in
        </Link>
      </Shell>
    );
  }

  if (user.emailVerified) {
    return (
      <Shell>
        <div className="text-5xl mb-space-md">✅</div>
        <h1 className="text-headline-sm font-headline-sm text-primary mb-2">You're verified!</h1>
        <p className="text-body-md text-on-surface-variant mb-space-lg">Your email is confirmed — you're all set.</p>
        <Link to={dest} className="inline-block rounded-full bg-primary px-6 py-3 text-label-lg font-label-lg text-on-primary">
          Continue
        </Link>
      </Shell>
    );
  }

  // Unverified, logged-in → code entry
  return (
    <Shell>
      <div className="w-14 h-14 rounded-2xl bg-secondary/10 text-secondary grid place-items-center mx-auto mb-4">
        <span className="material-symbols-outlined text-[28px]">mark_email_unread</span>
      </div>
      <h1 className="font-headline-md text-headline-md text-primary mb-1">Verify your email</h1>
      <p className="text-body-md text-on-surface-variant mb-6">
        We sent a 6-digit code to <span className="font-medium text-on-surface break-all">{user.email}</span>. Enter it below
        to finish setting up your account.
      </p>

      <input
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
        onKeyDown={(e) => e.key === "Enter" && verifyCode()}
        inputMode="numeric"
        autoFocus
        placeholder="123456"
        className="w-full max-w-[240px] mx-auto block rounded-xl border border-outline-variant/60 bg-surface px-4 py-3 text-headline-sm tracking-[0.4em] text-center outline-none focus:border-secondary focus:ring-2 focus:ring-secondary/20 transition"
      />
      {codeError && <p className="mt-3 text-body-sm text-error">{codeError}</p>}

      <button
        onClick={verifyCode}
        disabled={verifying || code.length !== 6}
        className="btn-primary w-full max-w-[240px] mx-auto mt-4 py-3"
      >
        {verifying ? "Verifying…" : "Verify & continue"}
      </button>

      <div className="mt-5 flex items-center justify-center gap-3 text-label-md font-label-md">
        {resendState === "sent" ? (
          <span className="text-tertiary">Code resent 📬</span>
        ) : (
          <button onClick={resend} disabled={resendState === "sending"} className="text-secondary hover:text-primary transition disabled:opacity-60">
            {resendState === "sending" ? "Sending…" : "Resend code"}
          </button>
        )}
        <span className="text-outline-variant">·</span>
        <button onClick={() => navigate(dest)} className="text-on-surface-variant hover:text-primary transition">
          Skip for now
        </button>
      </div>
    </Shell>
  );
}
