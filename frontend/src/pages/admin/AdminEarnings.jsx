import { useEffect, useState } from "react";
import { api } from "../../api";
import PageLoader from "../../components/PageLoader";

const RUPEE = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
const NUM = (n) => Number(n || 0).toLocaleString("en-IN");

// Human labels for the email categories tracked in the backend.
const EMAIL_LABELS = {
  verification: "Verify email",
  advance_paid: "Advance paid",
  artist_assigned: "Artist assigned",
  fully_paid: "Fully paid (balance)",
  admin_lead: "Lead alert (team)",
  other: "Other",
};
const EMAIL_ORDER = ["verification", "advance_paid", "artist_assigned", "fully_paid", "admin_lead", "other"];

// Admin view of the platform's commission cut. The artist dashboard shows each
// artist their payout; this shows the other side — what Qalashetra keeps.
export default function AdminEarnings() {
  const [data, setData] = useState(null);
  const [email, setEmail] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.adminEarnings().then(setData).catch((e) => setError(e.message));
    // Email stats are secondary — failing here shouldn't block the earnings view.
    api.adminEmailStats().then(setEmail).catch(() => {});
  }, []);

  if (error) return <div className="text-on-error-container">{error}</div>;
  if (!data) return <PageLoader fullscreen={false} />;

  const { commissionRate, completed, upcoming, outstandingBalance } = data;
  const cutPct = Math.round(commissionRate * 100);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight">Earnings</h1>
        <p className="font-body-md text-body-md text-on-surface-variant">
          Qalashetra's {cutPct}% commission — what the platform keeps after artist payouts.
        </p>
      </div>

      {/* Realized platform cut (completed events) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Stat label={`Platform earnings · ${cutPct}% cut`} value={RUPEE(completed.platformCut)} accent />
        <Stat label="Total collected (completed)" value={RUPEE(completed.revenue)} />
        <Stat label="Paid to artists (completed)" value={RUPEE(completed.artistPayouts)} />
      </div>

      <div className="flex items-start gap-2 rounded-xl bg-secondary/5 border border-secondary/20 px-4 py-3 text-body-sm text-on-surface">
        <span className="material-symbols-outlined text-[18px] text-secondary">insights</span>
        <span>
          From <b>{completed.count}</b> completed event{completed.count === 1 ? "" : "s"}, the platform earned{" "}
          <b>{RUPEE(completed.platformCut)}</b> and artists took home {RUPEE(completed.artistPayouts)}.
        </span>
      </div>

      {outstandingBalance > 0 && (
        <div className="flex items-start gap-2 rounded-xl bg-error-container/40 border border-error/20 px-4 py-3 text-body-sm text-on-surface">
          <span className="material-symbols-outlined text-[18px] text-error">account_balance_wallet</span>
          <span>
            <b>{RUPEE(outstandingBalance)}</b> in balance payments is still outstanding (advance paid, 60% balance
            not yet collected).
          </span>
        </div>
      )}

      {/* In the pipeline — collected but event not finished yet */}
      <div>
        <h2 className="font-headline-sm text-headline-sm text-primary mb-3">In the pipeline</h2>
        <p className="font-body-sm text-body-sm text-on-surface-variant mb-3">
          Paid, assigned or in-progress events — money collected, not yet realized as earnings.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Stat label={`Projected cut · ${cutPct}%`} value={RUPEE(upcoming.platformCut)} />
          <Stat label="Collected (pending)" value={RUPEE(upcoming.revenue)} />
          <Stat label={`Upcoming events`} value={upcoming.count} />
        </div>
      </div>

      {/* Email usage (Resend) */}
      {email && (
        <div>
          <h2 className="font-headline-sm text-headline-sm text-primary mb-1">Email usage</h2>
          <p className="font-body-sm text-body-sm text-on-surface-variant mb-3">
            Transactional emails sent via Resend. Free tier: {NUM(email.caps.daily)}/day · {NUM(email.caps.monthly)}/month.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Stat label="Total sent (all time)" value={NUM(email.total)} />
            <UsageStat label="This month" used={email.thisMonth} cap={email.caps.monthly} />
            <UsageStat label="Today" used={email.today} cap={email.caps.daily} />
          </div>

          <div className="mt-3 rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-5">
            <div className="text-label-sm font-label-sm uppercase tracking-wide text-on-surface-variant mb-3">
              By category (all time)
            </div>
            {EMAIL_ORDER.every((k) => !email.byCategory[k]) ? (
              <div className="text-body-sm text-on-surface-variant">No emails sent yet.</div>
            ) : (
              <div className="space-y-2">
                {EMAIL_ORDER.filter((k) => email.byCategory[k]).map((k) => (
                  <div key={k} className="flex items-center justify-between text-body-sm">
                    <span className="text-on-surface">{EMAIL_LABELS[k] || k}</span>
                    <span className="font-medium text-primary tabular-nums">{NUM(email.byCategory[k])}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function UsageStat({ label, used, cap }) {
  const pct = cap ? Math.min(100, Math.round((used / cap) * 100)) : 0;
  const warn = pct >= 80;
  return (
    <div className="rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-5">
      <div className="text-label-sm font-label-sm uppercase tracking-wide text-on-surface-variant">{label}</div>
      <div className="font-headline-lg text-headline-lg mt-1 tabular-nums text-primary">
        {NUM(used)}
        <span className="text-body-md text-on-surface-variant"> / {NUM(cap)}</span>
      </div>
      <div className="mt-2 h-2 rounded-full bg-surface-container overflow-hidden">
        <div className={`h-full ${warn ? "bg-error" : "bg-secondary"}`} style={{ width: `${pct}%` }} />
      </div>
      {warn && <div className="mt-1 text-label-sm text-error">Approaching limit</div>}
    </div>
  );
}

function Stat({ label, value, accent }) {
  return (
    <div className={`rounded-2xl border p-5 ${accent ? "bg-primary text-on-primary border-primary" : "bg-surface-container-lowest border-outline-variant/40"}`}>
      <div className={`text-label-sm font-label-sm uppercase tracking-wide ${accent ? "text-on-primary/70" : "text-on-surface-variant"}`}>{label}</div>
      <div className={`font-headline-lg text-headline-lg mt-1 tabular-nums ${accent ? "text-on-primary" : "text-primary"}`}>{value}</div>
    </div>
  );
}
