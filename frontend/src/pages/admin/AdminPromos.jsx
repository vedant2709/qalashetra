import { useCallback, useEffect, useState } from "react";
import { api } from "../../api";
import PageLoader from "../../components/PageLoader";

const RUPEE = (n) => "₹" + Number(n).toLocaleString("en-IN");

const describe = (p) => {
  const base = p.discountType === "percent" ? `${p.discountValue}% off` : `${RUPEE(p.discountValue)} off`;
  const cap = p.discountType === "percent" && p.maxDiscount != null ? ` (max ${RUPEE(p.maxDiscount)})` : "";
  return base + cap;
};

const EMPTY = {
  code: "",
  discountType: "flat",
  discountValue: "",
  maxDiscount: "",
  minOrderValue: "",
  usageLimit: "",
  expiresAt: "",
};

export default function AdminPromos() {
  const [promos, setPromos] = useState(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [creating, setCreating] = useState(false);
  const [working, setWorking] = useState(null);

  const load = useCallback(() => {
    setError("");
    api.adminPromos().then((d) => setPromos(d.promos)).catch((e) => setError(e.message));
  }, []);

  useEffect(() => { load(); }, [load]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const create = async (e) => {
    e.preventDefault();
    setCreating(true);
    setError("");
    try {
      // Build body: required fields + only the optional ones that were filled.
      const body = {
        code: form.code.trim().toUpperCase(),
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
      };
      if (form.discountType === "percent" && form.maxDiscount !== "") body.maxDiscount = Number(form.maxDiscount);
      if (form.minOrderValue !== "") body.minOrderValue = Number(form.minOrderValue);
      if (form.usageLimit !== "") body.usageLimit = Number(form.usageLimit);
      if (form.expiresAt !== "") body.expiresAt = form.expiresAt;
      await api.createPromo(body);
      setForm(EMPTY);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const toggle = async (p) => {
    setWorking(p._id);
    setError("");
    try {
      await api.updatePromo(p._id, { active: !p.active });
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setWorking(null);
    }
  };

  const field = "rounded-xl border border-outline-variant/60 bg-surface px-3 py-2 text-body-md focus:border-secondary outline-none";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight">Promo codes</h1>
        <p className="font-body-md text-body-md text-on-surface-variant">
          Create discount codes to hand to clients. The discount is applied on their booking before payment.
        </p>
      </div>

      {error && <div className="text-body-sm text-on-error-container bg-error-container rounded-xl px-3 py-2">{error}</div>}

      {/* Create form */}
      <form onSubmit={create} className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-label-sm font-label-sm text-on-surface-variant">Code</span>
            <input required value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
              placeholder="DIWALI500" className={`${field} uppercase tracking-wide`} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-label-sm font-label-sm text-on-surface-variant">Discount type</span>
            <select value={form.discountType} onChange={set("discountType")} className={field}>
              <option value="flat">Flat ₹ off</option>
              <option value="percent">Percentage %</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-label-sm font-label-sm text-on-surface-variant">
              {form.discountType === "percent" ? "Percent (1–100)" : "Amount (₹)"}
            </span>
            <input required type="number" min="1" value={form.discountValue} onChange={set("discountValue")}
              placeholder={form.discountType === "percent" ? "15" : "500"} className={field} />
          </label>
          {form.discountType === "percent" && (
            <label className="flex flex-col gap-1">
              <span className="text-label-sm font-label-sm text-on-surface-variant">Max discount ₹ (optional cap)</span>
              <input type="number" min="0" value={form.maxDiscount} onChange={set("maxDiscount")} placeholder="2000" className={field} />
            </label>
          )}
          <label className="flex flex-col gap-1">
            <span className="text-label-sm font-label-sm text-on-surface-variant">Min order ₹ (optional)</span>
            <input type="number" min="0" value={form.minOrderValue} onChange={set("minOrderValue")} placeholder="0" className={field} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-label-sm font-label-sm text-on-surface-variant">Usage limit (blank = unlimited)</span>
            <input type="number" min="1" value={form.usageLimit} onChange={set("usageLimit")} placeholder="1" className={field} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-label-sm font-label-sm text-on-surface-variant">Expires on (optional)</span>
            <input type="date" value={form.expiresAt} onChange={set("expiresAt")} className={field} />
          </label>
        </div>
        <button type="submit" disabled={creating} className="btn-primary px-5 py-2.5">
          {creating ? "Creating…" : "Create code"}
        </button>
      </form>

      {/* List */}
      {!promos ? (
        <PageLoader fullscreen={false} />
      ) : promos.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-8 text-center text-on-surface-variant">
          No promo codes yet — create one above.
        </div>
      ) : (
        <div className="space-y-3">
          {promos.map((p) => {
            const expired = p.expiresAt && new Date(p.expiresAt) <= new Date();
            const maxed = p.usageLimit != null && p.usedCount >= p.usageLimit;
            const live = p.active && !expired && !maxed;
            return (
              <div key={p._id} className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-headline-sm text-headline-sm text-primary tracking-wide">{p.code}</span>
                    <span className={`text-label-sm font-label-sm px-2.5 py-0.5 rounded-full font-semibold ${
                      live ? "bg-primary text-on-primary" : "bg-surface-variant text-on-surface-variant"
                    }`}>
                      {!p.active ? "inactive" : expired ? "expired" : maxed ? "used up" : "live"}
                    </span>
                  </div>
                  <div className="text-body-sm text-on-surface-variant mt-0.5">
                    {describe(p)}
                    {p.minOrderValue ? ` · min ${RUPEE(p.minOrderValue)}` : ""}
                    {" · "}
                    used {p.usedCount}{p.usageLimit != null ? `/${p.usageLimit}` : " (unlimited)"}
                    {p.expiresAt ? ` · expires ${new Date(p.expiresAt).toLocaleDateString()}` : ""}
                  </div>
                </div>
                <button
                  onClick={() => toggle(p)}
                  disabled={working === p._id}
                  className="px-4 py-2 rounded-full border border-outline-variant/60 text-label-md font-label-md text-on-surface-variant hover:border-secondary hover:text-secondary transition disabled:opacity-60"
                >
                  {working === p._id ? "…" : p.active ? "Deactivate" : "Activate"}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
