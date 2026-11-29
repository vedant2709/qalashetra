import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth/AuthContext";

/**
 * Landing page for the link in the verification email:
 *   /verify-email?token=<raw token>
 * Calls the API once, then refreshes the logged-in user so the soft-gate
 * banner disappears immediately.
 */
export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const { user, refresh } = useAuth();
  const [status, setStatus] = useState("verifying"); // verifying | success | error
  const [message, setMessage] = useState("");
  const ran = useRef(false); // guard React 18 StrictMode double-invoke

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    if (!token) {
      setStatus("error");
      setMessage("This verification link is missing its token.");
      return;
    }
    api
      .verifyEmail(token)
      .then(async () => {
        setStatus("success");
        await refresh(); // pull fresh emailVerified into the app
      })
      .catch((err) => {
        setStatus("error");
        setMessage(err.message || "This verification link is invalid or has expired.");
      });
  }, [token, refresh]);

  // Where the user should go next once verified.
  const next = user?.role === "admin" ? "/admin" : user?.role === "artist" ? "/artist" : "/book";

  return (
    <div className="min-h-screen grid place-items-center bg-surface px-margin">
      <div className="w-full max-w-md rounded-3xl bg-surface p-space-xl text-center shadow-[0_8px_40px_rgba(10,41,71,0.08)] border border-outline-variant/40">
        {status === "verifying" && (
          <>
            <div className="text-5xl mb-space-md animate-pulse">✉️</div>
            <h1 className="text-headline-sm font-headline-sm text-primary mb-2">Verifying your email…</h1>
            <p className="text-body-md text-on-surface-variant">One moment.</p>
          </>
        )}

        {status === "success" && (
          <>
            <div className="text-5xl mb-space-md">✅</div>
            <h1 className="text-headline-sm font-headline-sm text-primary mb-2">Email verified!</h1>
            <p className="text-body-md text-on-surface-variant mb-space-lg">
              You're all set. You can now book artists and check out.
            </p>
            <Link
              to={user ? next : "/login"}
              className="inline-block rounded-full bg-primary px-6 py-3 text-label-lg font-label-lg text-on-primary"
            >
              {user ? "Continue" : "Log in"}
            </Link>
          </>
        )}

        {status === "error" && (
          <>
            <div className="text-5xl mb-space-md">⚠️</div>
            <h1 className="text-headline-sm font-headline-sm text-primary mb-2">Verification failed</h1>
            <p className="text-body-md text-on-surface-variant mb-space-lg">{message}</p>
            {user ? (
              <ResendButton />
            ) : (
              <Link
                to="/login"
                className="inline-block rounded-full bg-primary px-6 py-3 text-label-lg font-label-lg text-on-primary"
              >
                Log in to resend
              </Link>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function ResendButton() {
  const [state, setState] = useState("idle"); // idle | sending | sent | error
  const [msg, setMsg] = useState("");

  const resend = async () => {
    setState("sending");
    try {
      await api.resendVerification();
      setState("sent");
    } catch (err) {
      setState("error");
      setMsg(err.message || "Could not send the email. Try again shortly.");
    }
  };

  if (state === "sent") {
    return <p className="text-body-md text-tertiary">A fresh verification link is on its way. 📬</p>;
  }
  return (
    <div>
      <button
        onClick={resend}
        disabled={state === "sending"}
        className="rounded-full bg-primary px-6 py-3 text-label-lg font-label-lg text-on-primary disabled:opacity-60"
      >
        {state === "sending" ? "Sending…" : "Resend verification email"}
      </button>
      {state === "error" && <p className="mt-3 text-body-sm text-error">{msg}</p>}
    </div>
  );
}
