import { useEffect, useState, useCallback } from "react";
import { api } from "../../api";
import { timeRange } from "../../lib/time";
import PageLoader from "../../components/PageLoader";
import CopyPayLink from "../../components/CopyPayLink";

const RUPEE = (n) => "₹" + Number(n).toLocaleString("en-IN");
const STATUS = {
  requested: "bg-secondary-container text-on-secondary-container",
  assigned: "bg-primary/10 text-primary",
  paid: "bg-primary text-on-primary",
  in_progress: "bg-tertiary-container text-on-tertiary-container",
  completed: "bg-surface-variant text-on-surface-variant",
  cancelled: "bg-error-container text-on-error-container",
};
const STATUS_LABEL = { in_progress: "In progress", to_confirm: "To confirm" };

// Combine the booking's calendar date with its endTime into a real end datetime.
function scheduledEnd(b) {
  if (!b.eventDate || !b.endTime) return null;
  const datePart = new Date(b.eventDate).toISOString().slice(0, 10); // YYYY-MM-DD
  const end = new Date(`${datePart}T${b.endTime}`); // interpreted in admin's local tz
  return isNaN(end.getTime()) ? null : end;
}
// Event's scheduled end has passed but it isn't completed/cancelled yet → nudge
// admin to confirm completion (covers the "artist had no network to check out" case).
function needsCompletionConfirm(b) {
  if (!["assigned", "in_progress"].includes(b.status)) return false;
  const end = scheduledEnd(b);
  return end ? Date.now() > end.getTime() : false;
}
// Allowed next statuses (mirrors the backend pay-first transition rules).
// paid → assigned happens via the Assign action, not a status button.
// assigned → in_progress → completed is driven by the artist's Start/End taps.
const NEXT = {
  requested: ["paid", "cancelled"],
  paid: ["cancelled"],
  assigned: ["completed", "cancelled"],
  in_progress: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};
const FILTERS = ["paid", "to_confirm", "requested", "assigned", "in_progress", "completed", "cancelled", "all"];

export default function AdminQueue() {
  const [filter, setFilter] = useState("paid");
  const [bookings, setBookings] = useState(null);
  const [artists, setArtists] = useState([]);
  const [error, setError] = useState("");
  const [assigningId, setAssigningId] = useState(null);
  const [picked, setPicked] = useState([]);
  const [working, setWorking] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      // "To confirm" isn't a stored status — fetch all and filter to events whose
      // scheduled end has passed but aren't completed yet.
      if (filter === "to_confirm") {
        const { bookings } = await api.adminBookings();
        setBookings(bookings.filter(needsCompletionConfirm));
      } else {
        const { bookings } = await api.adminBookings(filter === "all" ? undefined : filter);
        setBookings(bookings);
      }
    } catch (e) {
      setError(e.message);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api.adminArtists("approved").then((d) => setArtists(d.artists)).catch(() => {});
  }, []);

  const openAssign = (id) => {
    setAssigningId(id === assigningId ? null : id);
    setPicked([]);
  };

  const togglePick = (id) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const confirmAssign = async (bookingId) => {
    if (picked.length === 0) return;
    setWorking(true);
    setError("");
    try {
      await api.assignArtists(bookingId, picked);
      setAssigningId(null);
      setPicked([]);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setWorking(false);
    }
  };

  const changeStatus = async (bookingId, status) => {
    setWorking(true);
    setError("");
    try {
      await api.updateStatus(bookingId, status);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setWorking(false);
    }
  };

  const collectBalance = async (bookingId) => {
    setWorking(true);
    setError("");
    try {
      await api.collectBalance(bookingId);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setWorking(false);
    }
  };

  const toConfirmCount = bookings ? bookings.filter(needsCompletionConfirm).length : 0;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight">Request Queue</h1>
        <p className="font-body-md text-body-md text-on-surface-variant">
          Paid bookings awaiting an artist. (Unpaid ones are leads — chase them, or “Mark paid” once they pay.)
        </p>
      </div>

      {/* Filter tabs */}
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3.5 py-1.5 rounded-full border text-label-md font-label-md capitalize cursor-pointer transition ${
              filter === f
                ? "border-secondary bg-secondary/10 text-secondary"
                : "border-outline-variant/60 text-on-surface-variant"
            }`}
          >
            {STATUS_LABEL[f] || f}
          </button>
        ))}
      </div>

      {error && (
        <div className="text-body-sm text-on-error-container bg-error-container rounded-xl px-3 py-2">{error}</div>
      )}

      {/* Schedule-based nudge: events past their end time that still need confirming */}
      {filter !== "to_confirm" && toConfirmCount > 0 && (
        <button
          onClick={() => setFilter("to_confirm")}
          className="w-full flex items-center gap-2 rounded-xl bg-secondary/10 border border-secondary/30 px-4 py-3 text-left text-body-sm text-on-surface hover:bg-secondary/15 transition cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px] text-secondary">schedule</span>
          <span className="flex-1">
            <b>{toConfirmCount}</b> event{toConfirmCount === 1 ? "" : "s"} here {toConfirmCount === 1 ? "is" : "are"} past the
            scheduled end — confirm completion.
          </span>
          <span className="font-label-md font-label-md text-secondary whitespace-nowrap">View →</span>
        </button>
      )}

      {!bookings ? (
        <PageLoader fullscreen={false} />
      ) : bookings.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-8 text-center text-on-surface-variant">
          No bookings in “{filter}”.
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => {
            const canAssign = b.status === "paid" || b.status === "assigned";
            const confirm = needsCompletionConfirm(b);
            return (
              <div
                key={b._id}
                className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 shadow-[0_4px_20px_-6px_rgba(10,41,71,0.06)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-headline-sm text-headline-sm text-primary capitalize">
                      {b.occasion} · {b.guestCount} guests
                    </div>
                    <div className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                      {b.client?.name} · {b.client?.email}
                      {b.client?.phone ? ` · ${b.client.phone}` : ""}
                    </div>
                    <div className="font-body-sm text-body-sm text-on-surface-variant">
                      {new Date(b.eventDate).toLocaleDateString()}
                      {timeRange(b.startTime, b.endTime) && ` · ${timeRange(b.startTime, b.endTime)}`} · {b.location?.city || b.location?.address}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <span className={`text-label-sm font-label-sm px-2.5 py-1 rounded-full capitalize font-semibold ${STATUS[b.status]}`}>
                      {STATUS_LABEL[b.status] || b.status}
                    </span>
                    <span className="text-label-sm font-label-sm text-on-surface-variant capitalize">
                      via {b.contactPreference}
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {b.items.map((it, i) => (
                    <span key={i} className="text-label-sm font-label-sm bg-surface-container text-on-surface-variant rounded-full px-2.5 py-1">
                      {it.packageLabel}{it.quantity > 1 && ` ×${it.quantity}`}
                    </span>
                  ))}
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-outline-variant/30 pt-3">
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    {b.assignedArtists?.length
                      ? `${b.assignedArtists.length} artist(s) assigned`
                      : "No artist yet"}
                  </span>
                  <span className="font-headline-sm text-headline-sm text-primary">{RUPEE(b.totalPrice)}</span>
                </div>

                {/* Schedule nudge — end time passed, not completed */}
                {confirm && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl bg-secondary/10 border border-secondary/30 px-3 py-2.5 text-body-sm text-on-surface">
                    <span className="material-symbols-outlined text-[18px] text-secondary">schedule</span>
                    <span>
                      Scheduled end ({timeRange(b.startTime, b.endTime) || b.endTime}) has passed. If the event is done,
                      confirm completion — this unlocks the balance &amp; payout.
                    </span>
                  </div>
                )}

                {/* Actions */}
                <div className="mt-3 flex flex-wrap gap-2">
                  {canAssign && (
                    <button
                      onClick={() => openAssign(b._id)}
                      className="btn-primary px-4 py-2"
                    >
                      {b.status === "assigned" ? "Reassign artist" : "Assign artist"}
                    </button>
                  )}
                  {NEXT[b.status].map((s) => (
                    <button
                      key={s}
                      disabled={working}
                      onClick={() => changeStatus(b._id, s)}
                      className={`px-4 py-2 rounded-full text-label-md font-label-md transition cursor-pointer capitalize ${
                        s === "completed" && confirm
                          ? "bg-secondary text-on-secondary border border-secondary hover:brightness-95"
                          : "border border-outline-variant/60 text-on-surface-variant hover:border-secondary hover:text-secondary"
                      }`}
                    >
                      Mark {s}
                    </button>
                  ))}
                  {b.status === "completed" && b.paymentStatus === "advance_paid" && b.balanceAmount > 0 && (
                    <button
                      disabled={working}
                      onClick={() => collectBalance(b._id)}
                      className="px-4 py-2 rounded-full border border-secondary/60 text-label-md font-label-md text-secondary hover:bg-secondary/10 transition cursor-pointer"
                    >
                      Collect balance {RUPEE(b.balanceAmount)} (cash)
                    </button>
                  )}
                  <CopyPayLink booking={b} />
                </div>

                {/* Payment status */}
                {b.paymentStatus && b.paymentStatus !== "unpaid" && (
                  <div className="mt-2 text-body-sm text-on-surface-variant">
                    {b.paymentStatus === "fully_paid"
                      ? "✓ Fully paid"
                      : `Advance ${RUPEE(b.advanceAmount)} paid · balance ${RUPEE(b.balanceAmount)} due`}
                  </div>
                )}

                {/* Assign panel */}
                {assigningId === b._id && (
                  <div className="mt-4 rounded-xl border border-secondary/30 bg-secondary/5 p-4">
                    <div className="font-label-md font-label-md text-primary mb-2">Choose artist(s)</div>
                    {artists.length === 0 ? (
                      <div className="text-body-sm text-on-surface-variant">
                        No approved artists yet. Approve artists in the <b>Artists</b> tab first.
                      </div>
                    ) : (
                      <div className="grid sm:grid-cols-2 gap-2">
                        {artists.map((a) => (
                          <label
                            key={a._id}
                            className="flex items-center gap-2 bg-surface-container-lowest rounded-lg border border-outline-variant/40 px-3 py-2 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              className="accent-secondary"
                              checked={picked.includes(a._id)}
                              onChange={() => togglePick(a._id)}
                            />
                            <span className="text-body-sm text-on-surface">{a.name}</span>
                            <span className="text-label-sm text-on-surface-variant ml-auto">{a.email}</span>
                          </label>
                        ))}
                      </div>
                    )}
                    <div className="mt-3 flex gap-2">
                      <button
                        disabled={picked.length === 0 || working}
                        onClick={() => confirmAssign(b._id)}
                        className="btn-primary px-4 py-2"
                      >
                        {working ? "Assigning…" : `Confirm (${picked.length})`}
                      </button>
                      <button
                        onClick={() => setAssigningId(null)}
                        className="px-4 py-2 rounded-full border border-outline-variant/60 text-label-md font-label-md text-on-surface-variant cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
