import { useState } from "react";
import { api } from "../api";

const RUPEE = (n) => "₹" + Number(n).toLocaleString("en-IN");

// Promo code entry for an unpaid booking. Discount is applied server-side; the
// parent passes onChange() to refetch so the breakdown + Pay amount update.
export default function PromoSection({ booking, onChange }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const apply = async () => {
    if (!code.trim()) return;
    setBusy(true);
    setError("");
    try {
      await api.applyPromo(booking._id, code.trim());
      setCode("");
      onChange();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setError("");
    try {
      await api.removePromo(booking._id);
      onChange();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (booking.promoCode) {
    return (
      <div className="mt-3 flex items-center justify-between rounded-xl border border-tertiary/30 bg-tertiary-container/30 px-3 py-2.5">
        <span className="inline-flex items-center gap-1.5 text-body-sm text-on-surface">
          <span className="material-symbols-outlined text-[18px] text-tertiary">sell</span>
          Code <strong className="font-semibold">{booking.promoCode}</strong> applied — you saved {RUPEE(booking.discountAmount)}
        </span>
        <button
          onClick={remove}
          disabled={busy}
          className="text-label-md font-label-md text-on-surface-variant hover:text-error transition disabled:opacity-60"
        >
          Remove
        </button>
      </div>
    );
  }

  return (
    <div className="mt-3">
      <div className="flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => e.key === "Enter" && apply()}
          placeholder="Promo code"
          className="flex-1 rounded-xl border border-outline-variant/60 bg-surface px-3 py-2 text-body-md uppercase tracking-wide placeholder:normal-case placeholder:tracking-normal focus:border-secondary outline-none"
        />
        <button
          onClick={apply}
          disabled={busy || !code.trim()}
          className="rounded-xl border border-secondary/60 px-4 text-label-md font-label-md text-secondary hover:bg-secondary/10 transition disabled:opacity-50"
        >
          {busy ? "…" : "Apply"}
        </button>
      </div>
      {error && <p className="mt-1.5 text-body-sm text-error">{error}</p>}
    </div>
  );
}
