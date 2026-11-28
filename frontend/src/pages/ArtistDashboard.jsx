import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth/AuthContext";

const RUPEE = (n) => "₹" + Number(n).toLocaleString("en-IN");
const STATUS = {
  assigned: "bg-secondary-container text-on-secondary-container",
  completed: "bg-surface-variant text-on-surface-variant",
};

export default function ArtistDashboard() {
  const { user } = useAuth();
  const approved = user?.artistApproval === "approved";
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (approved) api.artistDashboard().then(setData).catch((e) => setError(e.message));
  }, [approved]);

  // Dashboard is locked until an admin approves the artist
  if (!approved) {
    return (
      <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant/40 p-10 text-center shadow-[0_8px_32px_-8px_rgba(10,41,71,0.1)]">
        <div className="w-16 h-16 rounded-2xl bg-secondary/10 text-secondary grid place-items-center mx-auto mb-5">
          <span className="material-symbols-outlined text-[32px]">lock</span>
        </div>
        <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight">Dashboard locked</h1>
        <p className="font-body-md text-body-md text-on-surface-variant mt-3 leading-relaxed">
          Your gigs and earnings unlock once an admin approves your account.
          Meanwhile, complete your{" "}
          <Link to="/artist/profile" className="text-secondary font-semibold">profile &amp; portfolio</Link>{" "}
          so you're ready to go.
        </p>
      </div>
    );
  }

  if (error) return <div className="text-on-error-container">{error}</div>;
  if (!data) return <div className="text-on-surface-variant">Loading…</div>;

  const { gigs, earnings } = data;
  const keepPct = Math.round((1 - earnings.commissionRate) * 100);
  const cutPct = Math.round(earnings.commissionRate * 100);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight">Dashboard</h1>
        <p className="font-body-md text-body-md text-on-surface-variant">
          Your gigs and exactly what you earn — no hidden cuts.
        </p>
      </div>

      {/* Earnings */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Stat label="Lifetime earnings" value={RUPEE(earnings.lifetime)} accent />
        <Stat label="Paid out (completed)" value={RUPEE(earnings.earned)} />
        <Stat label="Upcoming (assigned)" value={RUPEE(earnings.upcoming)} />
      </div>

      <div className="flex items-start gap-2 rounded-xl bg-secondary/5 border border-secondary/20 px-4 py-3 text-body-sm text-on-surface">
        <span className="material-symbols-outlined text-[18px] text-secondary">handshake</span>
        <span>
          <b>You keep {keepPct}%</b> of every gig. Qalashetra's cut is just {cutPct}% — and we show it on every
          booking below. We bring you steady work; you keep the lion's share.
        </span>
      </div>

      {/* Gigs */}
      <div>
        <h2 className="font-headline-sm text-headline-sm text-primary mb-3">Your gigs</h2>
        {gigs.length === 0 ? (
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-8 text-center text-on-surface-variant">
            No gigs yet. Keep your{" "}
            <Link to="/artist/profile" className="text-secondary font-semibold">profile & portfolio</Link>{" "}
            fresh — we'll send events your way.
          </div>
        ) : (
          <div className="space-y-4">
            {gigs.map((g) => (
              <div key={g._id} className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 shadow-[0_4px_20px_-6px_rgba(10,41,71,0.06)]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-headline-sm text-headline-sm text-primary capitalize">
                      {g.occasion} · {g.guestCount} guests
                    </div>
                    <div className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                      {new Date(g.eventDate).toLocaleDateString()} · {g.location?.city || g.location?.address} · Host: {g.clientName}
                    </div>
                  </div>
                  <span className={`text-label-sm font-label-sm px-2.5 py-1 rounded-full capitalize font-semibold ${STATUS[g.status] || "bg-surface-variant"}`}>
                    {g.status === "assigned" ? "Upcoming" : "Completed"}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {g.items.map((it, i) => (
                    <span key={i} className="text-label-sm font-label-sm bg-surface-container text-on-surface-variant rounded-full px-2.5 py-1">
                      {it.packageLabel} ×{it.quantity}
                    </span>
                  ))}
                </div>

                {/* Transparent payout breakdown */}
                <div className="mt-4 rounded-xl bg-surface/60 border border-outline-variant/30 p-3">
                  <div className="flex items-center justify-between text-body-sm text-on-surface-variant">
                    <span>Event total{g.artistCount > 1 ? ` (÷ ${g.artistCount} artists)` : ""}</span>
                    <span className="tabular-nums">{RUPEE(g.totalPrice)}</span>
                  </div>
                  <div className="flex items-center justify-between text-body-sm text-on-surface-variant">
                    <span>Qalashetra fee ({cutPct}%)</span>
                    <span className="tabular-nums">− {RUPEE(g.fee)}</span>
                  </div>
                  <div className="flex items-center justify-between font-label-lg text-label-lg text-primary border-t border-outline-variant/30 mt-2 pt-2">
                    <span>Your payout</span>
                    <span className="tabular-nums">{RUPEE(g.payout)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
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
