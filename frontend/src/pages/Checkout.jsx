import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth/AuthContext";
import { payForBooking, loadRazorpay } from "../lib/pay";
import PageLoader from "../components/PageLoader";
import { timeRange } from "../lib/time";
import PromoSection from "../components/PromoSection";
import TermsModal from "../components/TermsModal";

const RUPEE = (n) => "₹" + Number(n).toLocaleString("en-IN");
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

// Display label + icon per service key (items only store the key).
const SERVICE_META = {
  caricature: { label: "Caricature", icon: "draw" },
  doodle: { label: "Doodle Station", icon: "gesture" },
  weddingpainting: { label: "Wedding Painting", icon: "palette" },
};
const svcMeta = (key) => SERVICE_META[key] || { label: cap(key), icon: "palette" };

// Order-review / checkout step: summary + promo code + Pay now → Razorpay.
export default function Checkout() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(false);
  const [agreed, setAgreed] = useState(false); // must accept T&C before paying the advance
  const [termsOpen, setTermsOpen] = useState(false);

  const load = useCallback(() => {
    setError("");
    api.getBooking(id).then((d) => setBooking(d.booking)).catch((e) => setError(e.message));
  }, [id]);

  useEffect(() => { load(); }, [load]);

  // Warm the Razorpay SDK as soon as they reach checkout, so "Pay" is instant.
  useEffect(() => { loadRazorpay().catch(() => {}); }, []);

  const handlePay = async (phase = "advance") => {
    setPaying(true);
    setError("");
    try {
      await payForBooking(booking._id, user, phase);
      navigate("/bookings"); // confirmed / fully paid — shown there
    } catch (e) {
      if (e.message !== "Payment cancelled") setError(e.message);
    } finally {
      setPaying(false);
    }
  };

  if (error && !booking) return <div className="text-on-error-container">{error}</div>;
  if (!booking) return <PageLoader fullscreen={false} />;

  const unpaid = booking.status === "requested";
  const welcomeDiscount = booking.firstBookingDiscount || 0;
  const promoDiscount = booking.discountAmount || 0;
  const hasDiscount = welcomeDiscount > 0 || promoDiscount > 0;
  const subtotal = booking.subtotal ?? booking.totalPrice;

  // 40% advance now, 60% after the event. Indicative here; the server computes
  // and locks the exact amounts when the advance order is created.
  const ADVANCE_PCT = 40;
  // Stored amounts are only populated once the advance order is created (they
  // default to 0 before that), so fall back to the computed 40/60 split.
  const computedAdvance = Math.round((booking.totalPrice * ADVANCE_PCT) / 100);
  const advanceDue = booking.advanceAmount > 0 ? booking.advanceAmount : computedAdvance;
  const balanceDue = booking.balanceAmount > 0 ? booking.balanceAmount : booking.totalPrice - advanceDue;

  // Which payment stage this page is for. Any unpaid "requested" booking can pay
  // the advance here (incl. WhatsApp/callback leads sent a link by admin); the
  // backend enforces the same rule.
  const canPayAdvance = booking.status === "requested" && booking.paymentStatus === "unpaid";
  const canPayBalance = booking.status === "completed" && booking.paymentStatus === "advance_paid" && balanceDue > 0;

  const times = timeRange(booking.startTime, booking.endTime);
  const details = [
    ["event", new Date(booking.eventDate).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })],
    ["schedule", times || "Time to be confirmed"],
    ["location_on", booking.location?.city || booking.location?.address || "—"],
  ];

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div>
        <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight">
          {canPayBalance ? "Pay balance" : "Review & pay"}
        </h1>
        <p className="font-body-md text-body-md text-on-surface-variant">
          {canPayBalance
            ? "Your event is complete — pay the remaining balance to settle up."
            : "Check your order, add a promo code if you have one, then pay to confirm."}
        </p>
      </div>

      <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 shadow-[0_4px_20px_-6px_rgba(10,41,71,0.06)]">
        {/* Summary header */}
        <div className="font-headline-sm text-headline-sm text-primary capitalize">
          {cap(booking.occasion)} · {booking.guestCount} guests
        </div>

        {/* Event details */}
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
          {details.map(([icon, text]) => (
            <span key={icon} className="flex items-center gap-2 text-body-sm text-on-surface-variant">
              <span className="material-symbols-outlined text-secondary text-[18px]">{icon}</span>
              <span className="truncate">{text}</span>
            </span>
          ))}
        </div>

        {/* Service(s) */}
        <div className="mt-5">
          <div className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant mb-2">
            {booking.items.length > 1 ? "Your services" : "Your service"}
          </div>
          <div className="space-y-2">
            {booking.items.map((it, i) => {
              const m = svcMeta(it.service);
              return (
                <div key={i} className="flex items-center gap-3 rounded-xl border border-outline-variant/40 p-3">
                  <span className="w-10 h-10 rounded-xl grid place-items-center shrink-0 bg-secondary-container/60 text-on-secondary-container">
                    <span className="material-symbols-outlined text-[22px]">{m.icon}</span>
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-label-md text-label-md text-primary">{m.label}</span>
                    <span className="block text-body-sm text-on-surface-variant">
                      {it.packageLabel}{it.quantity > 1 ? ` ×${it.quantity}` : ""}
                    </span>
                  </span>
                  <span className="font-label-md text-label-md text-primary shrink-0">{RUPEE(it.lineTotal)}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Promo */}
        {unpaid && <PromoSection booking={booking} onChange={load} />}

        {/* Price breakdown */}
        <div className="mt-4 border-t border-outline-variant/30 pt-3 space-y-1">
          {hasDiscount && (
            <>
              <div className="flex items-center justify-between text-body-sm text-on-surface-variant">
                <span>Subtotal</span>
                <span>{RUPEE(subtotal)}</span>
              </div>
              {welcomeDiscount > 0 && (
                <div className="flex items-center justify-between text-body-sm text-tertiary">
                  <span>First-booking offer · 10% off</span>
                  <span>−{RUPEE(welcomeDiscount)}</span>
                </div>
              )}
              {promoDiscount > 0 && (
                <div className="flex items-center justify-between text-body-sm text-tertiary">
                  <span>Discount{booking.promoCode ? ` · ${booking.promoCode}` : ""}</span>
                  <span>−{RUPEE(promoDiscount)}</span>
                </div>
              )}
            </>
          )}
          <div className="flex items-center justify-between">
            <span className="font-body-md text-body-md text-on-surface-variant">
              {hasDiscount ? "Total payable" : "Total"}
            </span>
            <span className="font-headline-sm text-headline-sm text-primary">{RUPEE(booking.totalPrice)}</span>
          </div>

          {canPayAdvance && (
            <div className="mt-3 pt-3 border-t border-outline-variant/30">
              {/* Visual 40 / 60 split so the client sees now-vs-later at a glance */}
              <div className="flex h-2.5 rounded-full overflow-hidden bg-surface-container">
                <div className="bg-secondary" style={{ width: `${ADVANCE_PCT}%` }} />
                <div className="bg-secondary-container" style={{ width: `${100 - ADVANCE_PCT}%` }} />
              </div>
              <div className="grid grid-cols-2 gap-3 mt-3">
                <div className="rounded-xl border-2 border-secondary bg-secondary/5 p-3">
                  <div className="text-[11px] uppercase tracking-wider text-secondary font-semibold flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px]">bolt</span> Pay now · {ADVANCE_PCT}%
                  </div>
                  <div className="font-headline-sm text-headline-sm text-primary mt-0.5">{RUPEE(advanceDue)}</div>
                </div>
                <div className="rounded-xl border border-outline-variant/40 p-3">
                  <div className="text-[11px] uppercase tracking-wider text-on-surface-variant font-semibold flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px]">event_available</span> After event · {100 - ADVANCE_PCT}%
                  </div>
                  <div className="font-headline-sm text-headline-sm text-on-surface-variant mt-0.5">{RUPEE(balanceDue)}</div>
                </div>
              </div>
            </div>
          )}

          {canPayBalance && (
            <div className="mt-3 pt-3 border-t border-outline-variant/30">
              {/* Advance already settled — balance is what's due now */}
              <div className="flex h-2.5 rounded-full overflow-hidden bg-surface-container">
                <div className="bg-tertiary" style={{ width: `${ADVANCE_PCT}%` }} />
                <div className="bg-secondary" style={{ width: `${100 - ADVANCE_PCT}%` }} />
              </div>
              <div className="grid grid-cols-2 gap-3 mt-3">
                <div className="rounded-xl border border-outline-variant/40 p-3">
                  <div className="text-[11px] uppercase tracking-wider text-tertiary font-semibold flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px]">check_circle</span> Advance paid · {ADVANCE_PCT}%
                  </div>
                  <div className="font-headline-sm text-headline-sm text-on-surface-variant mt-0.5">{RUPEE(advanceDue)}</div>
                </div>
                <div className="rounded-xl border-2 border-secondary bg-secondary/5 p-3">
                  <div className="text-[11px] uppercase tracking-wider text-secondary font-semibold flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px]">bolt</span> Balance due · {100 - ADVANCE_PCT}%
                  </div>
                  <div className="font-headline-sm text-headline-sm text-primary mt-0.5">{RUPEE(balanceDue)}</div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Clear advance / balance message at the pay step */}
        {canPayAdvance && (
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-secondary/5 border border-secondary/20 px-4 py-3 text-body-sm text-on-surface">
            <span className="material-symbols-outlined text-[18px] text-secondary">info</span>
            <span>
              Pay just <b>{RUPEE(advanceDue)}</b> now ({ADVANCE_PCT}% advance) to confirm your booking.
              The remaining <b>{RUPEE(balanceDue)}</b> is payable after your event is completed.
            </span>
          </div>
        )}
        {canPayBalance && (
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-secondary/5 border border-secondary/20 px-4 py-3 text-body-sm text-on-surface">
            <span className="material-symbols-outlined text-[18px] text-secondary">info</span>
            <span>
              Your advance of <b>{RUPEE(advanceDue)}</b> is already paid. Pay the remaining
              <b> {RUPEE(balanceDue)}</b> balance to settle your booking in full.
            </span>
          </div>
        )}

        {error && <div className="mt-3 text-body-sm text-on-error-container bg-error-container rounded-xl px-3 py-2">{error}</div>}

        {/* Terms & Conditions gate — required before paying the advance */}
        {canPayAdvance && (
          <label className="mt-4 flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-secondary shrink-0"
            />
            <span className="text-body-sm text-on-surface">
              I have read and agree to the{" "}
              <button
                type="button"
                onClick={() => setTermsOpen(true)}
                className="text-secondary font-medium underline hover:text-primary"
              >
                Terms &amp; Conditions
              </button>
              .
            </span>
          </label>
        )}

        {/* Action */}
        {canPayAdvance ? (
          <button
            onClick={() => handlePay("advance")}
            disabled={paying || !agreed}
            className="btn-primary w-full mt-3 py-3"
          >
            {paying ? "Opening payment…" : !agreed ? "Agree to the Terms to continue" : `Pay ${RUPEE(advanceDue)} advance now`}
          </button>
        ) : canPayBalance ? (
          <button onClick={() => handlePay("balance")} disabled={paying} className="btn-primary w-full mt-4 py-3">
            {paying ? "Opening payment…" : `Pay ${RUPEE(balanceDue)} balance now`}
          </button>
        ) : (
          <div className="mt-4 text-center">
            <p className="text-body-sm text-on-surface-variant mb-2">
              {booking.paymentStatus === "fully_paid"
                ? "This booking is fully paid — thank you!"
                : unpaid
                ? "This booking will be confirmed by our team shortly."
                : "This booking is confirmed."}
            </p>
            <Link to="/bookings" className="text-secondary font-label-md">Go to My Bookings →</Link>
          </div>
        )}
      </div>

      <Link to="/bookings" className="inline-block text-label-md font-label-md text-on-surface-variant hover:text-primary">
        ← Back to My Bookings
      </Link>

      <TermsModal open={termsOpen} onClose={() => setTermsOpen(false)} />
    </div>
  );
}
