import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth/AuthContext";
import { payForBooking } from "../lib/pay";
import { timeRange } from "../lib/time";
import { bookingWhatsAppLink } from "../lib/whatsapp";
import { BookingCardSkeleton } from "../components/Skeleton";
import PromoSection from "../components/PromoSection";

const RUPEE = (n) => "₹" + Number(n).toLocaleString("en-IN");

// Client-facing presentation — intentionally NOT the raw internal status.
// After payment we reassure, never imply something is missing.
const CLIENT_STATUS = {
  requested: {
    label: "Awaiting confirmation",
    pill: "bg-secondary-container text-on-secondary-container",
    icon: "schedule",
    tone: "muted",
    note: (b) =>
      b.contactPreference === "pay"
        ? "Finish payment to lock in your booking."
        : "We’ll reach out shortly to confirm the details with you.",
  },
  paid: {
    label: "Confirmed",
    pill: "bg-primary text-on-primary",
    icon: "check_circle",
    tone: "good",
    note: () =>
      "Payment received — you’re all set! We’re now hand-picking a verified artist for your event, backed by our arrival guarantee.",
  },
  assigned: {
    label: "Artist confirmed",
    pill: "bg-secondary text-on-secondary",
    icon: "verified",
    tone: "good",
    note: (b) =>
      `Your ${b.assignedArtists?.length > 1 ? "artists are" : "artist is"} booked and ready for your event. See you there!`,
  },
  in_progress: {
    label: "In progress",
    pill: "bg-tertiary-container text-on-tertiary-container",
    icon: "brush",
    tone: "good",
    note: () => "Your event is underway — your artist has checked in. Enjoy!",
  },
  completed: {
    label: "Completed",
    pill: "bg-surface-variant text-on-surface-variant",
    icon: "celebration",
    tone: "muted",
    note: () => "Thank you — we hope your celebration was wonderful!",
  },
  cancelled: {
    label: "Cancelled",
    pill: "bg-error-container text-on-error-container",
    icon: "cancel",
    tone: "muted",
    note: () => "This booking was cancelled.",
  },
};

export default function MyBookings() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState(null);
  const [error, setError] = useState("");
  const [payingId, setPayingId] = useState(null);

  const load = useCallback(() => {
    api
      .myBookings()
      .then((d) => setBookings(d.bookings))
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handlePay = async (id, phase = "advance") => {
    setPayingId(id);
    setError("");
    try {
      await payForBooking(id, user, phase);
      load(); // refresh — booking is now "Confirmed" / "Fully paid"
    } catch (e) {
      if (e.message !== "Payment cancelled") setError(e.message);
    } finally {
      setPayingId(null);
    }
  };

  // Indicative 40% advance for a not-yet-paid booking (server locks the exact amount).
  const advanceOf = (total) => Math.round((total * 40) / 100);

  if (error) return <div className="text-on-error-container">{error}</div>;
  if (!bookings)
    return (
      <div className="space-y-4">
        <div className="skeleton h-9 w-44" />
        <BookingCardSkeleton />
        <BookingCardSkeleton />
      </div>
    );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight">My Bookings</h1>
        <Link to="/book" className="btn-primary px-4">
          + New booking
        </Link>
      </div>

      {bookings.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-10 text-center">
          <div className="w-16 h-16 rounded-2xl bg-secondary/10 text-secondary grid place-items-center mx-auto mb-4">
            <span className="material-symbols-outlined text-[32px]">celebration</span>
          </div>
          <h2 className="font-headline-sm text-headline-sm text-primary">No bookings yet</h2>
          <p className="font-body-md text-body-md text-on-surface-variant mt-1 mb-5">
            Your celebrations will show up here once you book an artist.
          </p>
          <Link to="/book" className="btn-primary px-6 py-3">
            Book your first artist
          </Link>
        </div>
      ) : (
        bookings.map((b) => {
          const s = CLIENT_STATUS[b.status] || CLIENT_STATUS.requested;
          return (
            <div
              key={b._id}
              className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 shadow-[0_4px_20px_-6px_rgba(10,41,71,0.06)]"
            >
              <div className="flex items-center justify-between">
                <div className="font-headline-sm text-headline-sm text-primary capitalize">
                  {b.occasion} · {b.guestCount} guests
                </div>
                <span className={`inline-flex items-center gap-1 text-label-sm font-label-sm px-2.5 py-1 rounded-full font-semibold ${s.pill}`}>
                  <span className="material-symbols-outlined text-[14px]">{s.icon}</span>
                  {s.label}
                </span>
              </div>
              <div className="font-body-sm text-body-sm text-on-surface-variant mt-1">
                {new Date(b.eventDate).toLocaleDateString()}
                {timeRange(b.startTime, b.endTime) && ` · ${timeRange(b.startTime, b.endTime)}`} · {b.location?.city || b.location?.address}
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {b.items.map((it, i) => (
                  <span key={i} className="text-label-sm font-label-sm bg-surface-container text-on-surface-variant rounded-full px-2.5 py-1">
                    {it.packageLabel}{it.quantity > 1 && ` ×${it.quantity}`}
                  </span>
                ))}
              </div>

              {/* Reassurance message — positive after payment */}
              <div
                className={`mt-3 flex items-start gap-2 rounded-xl px-3 py-2.5 text-body-sm ${
                  s.tone === "good"
                    ? "bg-secondary/5 border border-secondary/20 text-on-surface"
                    : "bg-surface-container text-on-surface-variant"
                }`}
              >
                <span className={`material-symbols-outlined text-[18px] ${s.tone === "good" ? "text-secondary" : "text-on-surface-variant"}`}>
                  {s.icon}
                </span>
                <span>{s.note(b)}</span>
              </div>

              {b.status === "requested" && b.contactPreference === "pay" && (
                <>
                  <PromoSection booking={b} onChange={load} />
                  <p className="mt-3 text-body-sm text-on-surface-variant">
                    Pay <b className="text-on-surface">{RUPEE(advanceOf(b.totalPrice))}</b> now (40% advance) to confirm.
                    The remaining <b className="text-on-surface">{RUPEE(b.totalPrice - advanceOf(b.totalPrice))}</b> is due after your event.
                  </p>
                  <button
                    onClick={() => handlePay(b._id, "advance")}
                    disabled={payingId === b._id}
                    className="btn-primary w-full mt-2 py-2.5"
                  >
                    {payingId === b._id ? "Opening payment…" : `Pay ${RUPEE(advanceOf(b.totalPrice))} advance (40%)`}
                  </button>
                </>
              )}

              {b.status === "requested" && b.contactPreference === "whatsapp" && bookingWhatsAppLink(b, user) && (
                <a
                  href={bookingWhatsAppLink(b, user)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-primary w-full mt-3 py-2.5 block text-center"
                >
                  Message us on WhatsApp
                </a>
              )}

              {b.status === "completed" && b.paymentStatus === "advance_paid" && b.balanceAmount > 0 && (
                <>
                  <p className="mt-3 text-body-sm text-on-surface-variant">
                    Your event is done. Final payment: <b className="text-on-surface">{RUPEE(b.balanceAmount)}</b> balance
                    (you already paid {RUPEE(b.advanceAmount)} advance).
                  </p>
                  <button
                    onClick={() => handlePay(b._id, "balance")}
                    disabled={payingId === b._id}
                    className="btn-primary w-full mt-2 py-2.5"
                  >
                    {payingId === b._id ? "Opening payment…" : `Pay balance ${RUPEE(b.balanceAmount)}`}
                  </button>
                </>
              )}

              <div className="mt-3 border-t border-outline-variant/30 pt-3 space-y-1">
                {(b.firstBookingDiscount > 0 || b.discountAmount > 0) && (
                  <>
                    <div className="flex items-center justify-between text-body-sm text-on-surface-variant">
                      <span>Subtotal</span>
                      <span>{RUPEE(b.subtotal)}</span>
                    </div>
                    {b.firstBookingDiscount > 0 && (
                      <div className="flex items-center justify-between text-body-sm text-tertiary">
                        <span>First-booking offer · 10% off</span>
                        <span>−{RUPEE(b.firstBookingDiscount)}</span>
                      </div>
                    )}
                    {b.discountAmount > 0 && (
                      <div className="flex items-center justify-between text-body-sm text-tertiary">
                        <span>Discount{b.promoCode ? ` · ${b.promoCode}` : ""}</span>
                        <span>−{RUPEE(b.discountAmount)}</span>
                      </div>
                    )}
                  </>
                )}
                <div className="flex items-center justify-between">
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    {b.firstBookingDiscount > 0 || b.discountAmount > 0 ? "Total payable" : "Total"}
                  </span>
                  <span className="font-headline-sm text-headline-sm text-primary">{RUPEE(b.totalPrice)}</span>
                </div>

                {b.paymentStatus === "advance_paid" && (
                  <>
                    <div className="flex items-center justify-between text-body-sm text-tertiary">
                      <span>Advance paid (40%)</span>
                      <span>{RUPEE(b.advanceAmount)}</span>
                    </div>
                    <div className="flex items-center justify-between text-body-sm text-on-surface-variant">
                      <span>Balance due{b.status === "completed" ? " now" : " after event"}</span>
                      <span>{RUPEE(b.balanceAmount)}</span>
                    </div>
                  </>
                )}
                {b.paymentStatus === "fully_paid" && (
                  <div className="flex items-center justify-between text-body-sm text-tertiary font-medium">
                    <span>✓ Fully paid</span>
                    <span>{RUPEE(b.totalPrice)}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
