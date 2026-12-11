import { useEffect, useState } from "react";
import { api } from "../../api";
import PageLoader from "../../components/PageLoader";

const RUPEE = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

// Admin view of the platform's commission cut. The artist dashboard shows each
// artist their payout; this shows the other side — what Qalashetra keeps.
export default function AdminEarnings() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.adminEarnings().then(setData).catch((e) => setError(e.message));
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
