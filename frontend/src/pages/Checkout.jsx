import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth/AuthContext";
import { payForBooking } from "../lib/pay";
import { timeRange } from "../lib/time";
import PromoSection from "../components/PromoSection";

const RUPEE = (n) => "₹" + Number(n).toLocaleString("en-IN");
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

// Order-review / checkout step: summary + promo code + Pay now → Razorpay.
export default function Checkout() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(false);

  const load = useCallback(() => {
    setError("");
    api.getBooking(id).then((d) => setBooking(d.booking)).catch((e) => setError(e.message));
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const handlePay = async () => {
    setPaying(true);
    setError("");
    try {
      await payForBooking(booking._id, user);
      navigate("/bookings"); // confirmed — shows "Confirmed" there
    } catch (e) {
      if (e.message !== "Payment cancelled") setError(e.message);
    } finally {
      setPaying(false);
    }
  };

  if (error && !booking) return <div className="text-on-error-container">{error}</div>;
  if (!booking) return <div className="text-on-surface-variant">Loading…</div>;

  const unpaid = booking.status === "requested";
  const welcomeDiscount = booking.firstBookingDiscount || 0;
  const promoDiscount = booking.discountAmount || 0;
  const hasDiscount = welcomeDiscount > 0 || promoDiscount > 0;
  const subtotal = booking.subtotal ?? booking.totalPrice;

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div>
        <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight">Review & pay</h1>
        <p className="font-body-md text-body-md text-on-surface-variant">
          Check your order, add a promo code if you have one, then pay to confirm.
        </p>
      </div>

      <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 shadow-[0_4px_20px_-6px_rgba(10,41,71,0.06)]">
        {/* Summary header */}
        <div className="flex items-center justify-between">
          <div className="font-headline-sm text-headline-sm text-primary capitalize">
            {cap(booking.occasion)} · {booking.guestCount} guests
          </div>
        </div>
        <div className="font-body-sm text-body-sm text-on-surface-variant mt-1">
          {new Date(booking.eventDate).toLocaleDateString()}
          {timeRange(booking.startTime, booking.endTime) && ` · ${timeRange(booking.startTime, booking.endTime)}`} · {booking.location?.city || booking.location?.address}
        </div>

        {/* Line items */}
        <div className="mt-4 space-y-2">
          {booking.items.map((it, i) => (
            <div key={i} className="flex items-center justify-between text-body-sm">
              <span className="text-on-surface">{it.packageLabel}{it.quantity > 1 && <span className="text-on-surface-variant"> ×{it.quantity}</span>}</span>
              <span className="text-on-surface">{RUPEE(it.lineTotal)}</span>
            </div>
          ))}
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
        </div>

        {error && <div className="mt-3 text-body-sm text-on-error-container bg-error-container rounded-xl px-3 py-2">{error}</div>}

        {/* Action */}
        {unpaid && booking.contactPreference === "pay" ? (
          <button onClick={handlePay} disabled={paying} className="btn-primary w-full mt-4 py-3">
            {paying ? "Opening payment…" : `Pay ${RUPEE(booking.totalPrice)} now`}
          </button>
        ) : (
          <div className="mt-4 text-center">
            <p className="text-body-sm text-on-surface-variant mb-2">
              {unpaid ? "This booking will be confirmed by our team shortly." : "This booking is already confirmed."}
            </p>
            <Link to="/bookings" className="text-secondary font-label-md">Go to My Bookings →</Link>
          </div>
        )}
      </div>

      <Link to="/bookings" className="inline-block text-label-md font-label-md text-on-surface-variant hover:text-primary">
        ← Back to My Bookings
      </Link>
    </div>
  );
}
