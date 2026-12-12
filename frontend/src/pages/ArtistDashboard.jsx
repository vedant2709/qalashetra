import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth/AuthContext";
import { timeRange, eventInstantMs, clockIST } from "../lib/time";
import PageLoader from "../components/PageLoader";

const RUPEE = (n) => "₹" + Number(n).toLocaleString("en-IN");
const GRACE_MIN = 15;
const STATUS = {
  assigned: "bg-secondary-container text-on-secondary-container",
  in_progress: "bg-tertiary-container text-on-tertiary-container",
  completed: "bg-surface-variant text-on-surface-variant",
};
const STATUS_LABEL = { assigned: "Upcoming", in_progress: "In progress", completed: "Completed" };

export default function ArtistDashboard() {
  const { user } = useAuth();
  const approved = user?.artistApproval === "approved";
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [busyId, setBusyId] = useState("");

  const load = useCallback(() => {
    api.artistDashboard().then(setData).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (approved) load();
  }, [approved, load]);

  // Re-tick every 30s so a time-gated Start button unlocks on its own.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const act = async (fn, id) => {
    setBusyId(id);
    setError("");
    try {
      await fn(id);
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId("");
    }
  };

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
  if (!data) return <PageLoader fullscreen={false} />;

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

      {/* Earnings — "Paid out" only counts gigs the client has fully paid for */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat label="Paid out" value={RUPEE(earnings.earned)} accent />
        <Stat label="Processing" value={RUPEE(earnings.processing)} />
        <Stat label="Upcoming" value={RUPEE(earnings.upcoming)} />
        <Stat label="Lifetime" value={RUPEE(earnings.lifetime)} />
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
            {gigs.map((g) => {
              const startMs = eventInstantMs(g.eventDate, g.startTime);
              const opensMs = startMs != null ? startMs - GRACE_MIN * 60000 : null;
              const canStart = g.status === "assigned" && opensMs != null && now >= opensMs;
              const overdue = g.status === "assigned" && startMs != null && now >= startMs;
              const endMs = eventInstantMs(g.eventDate, g.endTime);
              const endPassed = g.status === "in_progress" && endMs != null && now >= endMs;
              const overtime = g.overtimeMinutes || 0;
              return (
              <div
                key={g._id}
                className={`bg-surface-container-lowest rounded-2xl border p-5 shadow-[0_4px_20px_-6px_rgba(10,41,71,0.06)] ${
                  overdue ? "border-error/50 ring-1 ring-error/20" : "border-outline-variant/40"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-headline-sm text-headline-sm text-primary capitalize">
                      {g.occasion} · {g.guestCount} guests
                    </div>
                    <div className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                      {new Date(g.eventDate).toLocaleDateString()}
                      {timeRange(g.startTime, g.endTime) && ` · ${timeRange(g.startTime, g.endTime)}`} · {g.location?.city || g.location?.address} · Host: {g.clientName}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span className={`text-label-sm font-label-sm px-2.5 py-1 rounded-full font-semibold ${STATUS[g.status] || "bg-surface-variant"}`}>
                      {STATUS_LABEL[g.status] || g.status}
                    </span>
                    {overdue && (
                      <span className="inline-flex items-center gap-1 text-label-sm font-label-sm px-2.5 py-1 rounded-full font-semibold bg-error-container text-on-error-container">
                        <span className="material-symbols-outlined text-[14px]">schedule</span> Overdue to start
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {g.items.map((it, i) => (
                    <span key={i} className="text-label-sm font-label-sm bg-surface-container text-on-surface-variant rounded-full px-2.5 py-1">
                      {it.packageLabel}{it.quantity > 1 && ` ×${it.quantity}`}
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

                  {/* Payout is released only after the client fully pays the platform */}
                  {g.payoutState === "processing" && (
                    <div className="mt-2 flex items-start gap-1.5 text-body-sm text-on-surface-variant">
                      <span className="material-symbols-outlined text-[16px] text-secondary">schedule</span>
                      <span>Payout processing — your earnings will be transferred once the booking is fully settled.</span>
                    </div>
                  )}
                  {g.payoutState === "paid" && (
                    <div className="mt-2 flex items-center gap-1.5 text-body-sm text-tertiary font-medium">
                      <span className="material-symbols-outlined text-[16px]">check_circle</span>
                      Paid out
                    </div>
                  )}
                </div>

                {/* Time-gated check-in / check-out */}
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  {g.status === "assigned" && (
                    <>
                      <button
                        onClick={() => act(api.startGig, g._id)}
                        disabled={!canStart || busyId === g._id}
                        className="btn-primary px-5 py-2.5 disabled:opacity-50"
                      >
                        {busyId === g._id ? "Starting…" : "Start gig"}
                      </button>
                      {!canStart && opensMs != null && (
                        <span className="text-body-sm text-on-surface-variant">
                          Unlocks at {clockIST(new Date(opensMs))} (15 min before start)
                        </span>
                      )}
                      {overdue && (
                        <span className="inline-flex items-center gap-1.5 text-body-sm text-error font-medium">
                          <span className="material-symbols-outlined text-[16px]">schedule</span>
                          Running late — start now to log your check-in.
                        </span>
                      )}
                    </>
                  )}

                  {g.status === "in_progress" && (
                    <>
                      <button
                        onClick={() => act(api.endGig, g._id)}
                        disabled={busyId === g._id}
                        className="rounded-xl border border-error/60 px-5 py-2.5 text-label-md font-label-md text-error hover:bg-error/10 transition disabled:opacity-50"
                      >
                        {busyId === g._id ? "Ending…" : "End gig"}
                      </button>
                      <span className="text-body-sm text-tertiary font-medium">
                        Started {clockIST(g.startedAt)}
                      </span>
                      {endPassed && (
                        <span className="inline-flex items-center gap-1.5 text-body-sm text-secondary font-medium">
                          <span className="material-symbols-outlined text-[16px]">schedule</span>
                          Scheduled end has passed — tap End gig when you're done.
                        </span>
                      )}
                    </>
                  )}

                  {g.status === "completed" && (g.startedAt || g.endedAt) && (
                    <span className="text-body-sm text-on-surface-variant">
                      {g.startedAt && `Started ${clockIST(g.startedAt)}`}
                      {g.endedAt && ` · Ended ${clockIST(g.endedAt)}`}
                      {overtime > GRACE_MIN && (
                        <span className="text-error font-medium"> · Ran {overtime} min over</span>
                      )}
                    </span>
                  )}
                </div>
              </div>
              );
            })}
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
