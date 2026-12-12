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
    <div className="mb-space-lg rounded-2xl border border-secondary/30 bg-secondary/[0.06] px-4 py-3.5 shadow-[0_4px_20px_-10px_rgba(10,41,71,0.15)]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-secondary/15 text-secondary grid place-items-center shrink-0">
            <span className="material-symbols-outlined text-[20px]">mark_email_unread</span>
          </span>
          <p className="text-body-sm text-on-surface leading-relaxed">
            <strong className="font-semibold text-primary">Verify your email address.</strong> We sent a 6-digit code to{" "}
            <span className="font-medium break-all">{user.email}</span>.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 pl-12 sm:pl-0">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            onKeyDown={(e) => e.key === "Enter" && verify()}
            inputMode="numeric"
            placeholder="123456"
            className="w-28 rounded-xl border border-outline-variant/60 bg-surface-container-lowest px-3 py-2 text-body-md tracking-[0.25em] text-center outline-none focus:border-secondary focus:ring-2 focus:ring-secondary/20 transition"
          />
          <button
            onClick={verify}
            disabled={verifying || code.length !== 6}
            className="rounded-full bg-secondary px-4 py-2 text-label-md font-label-md text-on-secondary hover:brightness-95 active:scale-[0.98] transition disabled:opacity-50 disabled:active:scale-100"
          >
            {verifying ? "Verifying…" : "Verify"}
          </button>
          {resendState === "sent" ? (
            <span className="text-label-md font-label-md text-tertiary whitespace-nowrap">Resent 📬</span>
          ) : (
            <button
              onClick={resend}
              disabled={resendState === "sending"}
              className="text-label-md font-label-md text-secondary hover:text-primary transition disabled:opacity-60 whitespace-nowrap"
            >
              {resendState === "sending" ? "Sending…" : "Resend"}
            </button>
          )}
        </div>
      </div>

      {error && <p className="mt-2 text-body-sm text-error pl-12 sm:pl-0">{error}</p>}
    </div>
  );
}
