import { useState } from "react";
import { api } from "../api";
import { useAuth } from "../auth/AuthContext";

/**
 * Soft-gate nudge. Shows while the logged-in client hasn't verified their email —
 * payment is blocked server-side until they do. They can verify right here by
 * typing the 6-digit code from their email (no leaving the page), or resend it.
 */
export default function VerifyBanner() {
  const { user, refresh } = useAuth();
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");
  const [resendState, setResendState] = useState("idle"); // idle | sending | sent | error

  // Admins/artists aren't gated; only nudge unverified client accounts.
  if (!user || user.emailVerified || user.role !== "client") return null;

  const verify = async () => {
    if (code.length !== 6) return;
    setVerifying(true);
    setError("");
    try {
      await api.verifyEmailCode(code);
      await refresh(); // user.emailVerified flips → banner disappears
    } catch (err) {
      setError(err.message || "Couldn't verify — try again.");
    } finally {
      setVerifying(false);
    }
  };

  const resend = async () => {
    setResendState("sending");
    setError("");
    try {
      await api.resendVerification();
      setResendState("sent");
    } catch (err) {
      setResendState("error");
      setError(err.message || "Couldn't send — try again shortly.");
    }
  };

  return (
    <div className="mb-space-lg rounded-2xl border border-tertiary/30 bg-tertiary-container/40 px-space-md py-3">
      <div className="flex items-start gap-2.5">
        <span className="material-symbols-outlined text-[20px] text-tertiary">mark_email_unread</span>
        <div className="flex-1">
          <p className="text-body-sm text-on-surface">
            <strong className="font-medium">Verify your email to pay.</strong> We sent a 6-digit code to{" "}
            <span className="font-medium">{user.email}</span> — enter it below.
          </p>

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              onKeyDown={(e) => e.key === "Enter" && verify()}
              inputMode="numeric"
              placeholder="123456"
              className="w-32 rounded-xl border border-outline-variant/60 bg-surface px-3 py-2 text-body-md tracking-[0.3em] text-center outline-none focus:border-secondary"
            />
            <button
              onClick={verify}
              disabled={verifying || code.length !== 6}
              className="rounded-full bg-primary px-4 py-2 text-label-md font-label-md text-on-primary disabled:opacity-50"
            >
              {verifying ? "Verifying…" : "Verify"}
            </button>
            {resendState === "sent" ? (
              <span className="text-label-md font-label-md text-tertiary">Code resent 📬</span>
            ) : (
              <button
                onClick={resend}
                disabled={resendState === "sending"}
                className="text-label-md font-label-md text-secondary hover:text-primary transition disabled:opacity-60"
              >
                {resendState === "sending" ? "Sending…" : "Resend code"}
              </button>
            )}
          </div>

          {error && <p className="mt-2 text-body-sm text-error">{error}</p>}
        </div>
      </div>
    </div>
  );
}
