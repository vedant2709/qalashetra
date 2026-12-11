import { useState } from "react";

// Admin helper: copies the client-facing payment page URL for a booking so it
// can be sent as a reminder. The link is login-gated and ownership-checked —
// only the booking's own client can pay through it.
//   - advance link: booking is still "requested" and unpaid
//   - balance link: event "completed", advance paid, balance outstanding
export default function CopyPayLink({ booking, className = "" }) {
  const [copied, setCopied] = useState(false);

  const advance = booking.status === "requested" && booking.paymentStatus === "unpaid";
  const balance =
    booking.status === "completed" && booking.paymentStatus === "advance_paid" && booking.balanceAmount > 0;
  if (!advance && !balance) return null;

  const stage = balance ? "balance" : "advance";
  const url = `${window.location.origin}/checkout/${booking._id}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Fallback for browsers / non-secure contexts without the Clipboard API.
      const ta = document.createElement("textarea");
      ta.value = url;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
      } catch {
        /* ignore */
      }
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      type="button"
      onClick={copy}
      title={url}
      className={`px-4 py-2 rounded-full border border-outline-variant/60 text-label-md font-label-md text-on-surface-variant hover:text-primary hover:border-secondary transition flex items-center gap-1.5 ${className}`}
    >
      <span className="material-symbols-outlined text-[18px]">{copied ? "check" : "link"}</span>
      {copied ? "Link copied!" : `Copy ${stage} payment link`}
    </button>
  );
}
