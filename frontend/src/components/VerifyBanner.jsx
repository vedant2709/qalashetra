import { useState } from "react";
import { api } from "../api";
import { useAuth } from "../auth/AuthContext";

/**
 * Soft-gate nudge. Shows while the logged-in user hasn't verified their email —
 * booking/checkout are blocked server-side until they do. Lets them trigger a
 * resend without leaving the page.
 */
export default function VerifyBanner() {
  const { user } = useAuth();
  const [state, setState] = useState("idle"); // idle | sending | sent | error
  const [msg, setMsg] = useState("");

  // Admins/artists aren't gated; only nag unverified client accounts.
  if (!user || user.emailVerified || user.role !== "client") return null;

  const resend = async () => {
    setState("sending");
    try {
      await api.resendVerification();
      setState("sent");
    } catch (err) {
      setState("error");
      setMsg(err.message || "Couldn't send — try again shortly.");
    }
  };

  return (
    <div className="mb-space-lg rounded-2xl border border-tertiary/30 bg-tertiary-container/40 px-space-md py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="material-symbols-outlined text-[20px] text-tertiary">mark_email_unread</span>
          <p className="text-body-sm text-on-surface">
            <strong className="font-medium">Verify your email</strong> to book an artist and check out.
            We sent a link to <span className="font-medium">{user.email}</span>.
          </p>
        </div>
        {state === "sent" ? (
          <span className="text-label-md font-label-md text-tertiary whitespace-nowrap">Sent 📬</span>
        ) : (
          <button
            onClick={resend}
            disabled={state === "sending"}
            className="whitespace-nowrap rounded-full bg-primary px-4 py-2 text-label-md font-label-md text-on-primary disabled:opacity-60"
          >
            {state === "sending" ? "Sending…" : "Resend email"}
          </button>
        )}
      </div>
      {state === "error" && <p className="mt-2 text-body-sm text-error">{msg}</p>}
    </div>
  );
}
