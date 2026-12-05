import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth/AuthContext";
import { bookingWhatsAppLink } from "../lib/whatsapp";

const RUPEE = (n) => "₹" + Number(n).toLocaleString("en-IN");
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const shortDate = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const DRAFT_KEY = "qala_booking_draft"; // carries the config through login

export default function Book() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [occasion, setOccasion] = useState("");
  const [guestCount, setGuestCount] = useState(100);
  const [eventDate, setEventDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [contactPreference, setContactPreference] = useState("pay");
  const [selected, setSelected] = useState({}); // service -> { packageId, quantity }

  // Advisory, auto-fetched availability for the chosen date. Shown as a status
  // pill on each service card (Available / Limited / Not available). Not enforced.
  const [availability, setAvailability] = useState(null); // { [service]: {label,total,remaining,available} }
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    api.catalog().then(setCatalog).catch((e) => setError(e.message));
  }, []);

  const toggleService = (key) => {
    setSelected((prev) => {
      const next = { ...prev };
      if (next[key]) {
        delete next[key];
      } else {
        const svc = catalog.services[key];
        const firstPkg = Object.keys(svc.packages)[0];
        // Single-artist model: one artist per service.
        next[key] = { packageId: firstPkg, quantity: 1 };
      }
      return next;
    });
  };

  const pickPackage = (key, packageId) =>
    setSelected((prev) => ({ ...prev, [key]: { ...prev[key], packageId } }));

  // Auto-check availability whenever the event date changes — no button to press.
  // Debounced so flicking through dates coalesces into a single request.
  useEffect(() => {
    if (!eventDate) {
      setAvailability(null);
      return;
    }
    let cancelled = false;
    setChecking(true);
    const t = setTimeout(() => {
      api
        .checkAvailability(eventDate)
        .then((res) => !cancelled && setAvailability(res.services))
        .catch(() => !cancelled && setAvailability(null))
        .finally(() => !cancelled && setChecking(false));
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [eventDate]);

  // Customer-friendly status pill for a service on the chosen date. Single-artist
  // model, so a service is simply Available (≥1 free) or Not available. Hides raw
  // counts. Returns null when there's no date yet.
  const statusFor = (key) => {
    if (!eventDate) return null;
    const a = availability?.[key];
    if (checking || !a) return { text: "Checking…", cls: "text-on-surface-variant" };
    if (a.total === 0 || a.remaining === 0)
      return { text: `Not available ${a.total === 0 ? "" : "on " + shortDate(eventDate)}`.trim(), cls: "text-on-surface-variant" };
    return { text: "Available", cls: "text-tertiary" };
  };

  const total = useMemo(() => {
    if (!catalog) return 0;
    return Object.entries(selected).reduce((sum, [key, sel]) => {
      const price = catalog.services[key].packages[sel.packageId].price;
      return sum + price * (sel.quantity || 1);
    }, 0);
  }, [catalog, selected]);

  const currentDraft = () => ({
    occasion, guestCount, phone, eventDate, startTime, endTime, address, city, contactPreference, selected,
  });

  const payloadFrom = (d) => ({
    occasion: d.occasion,
    guestCount: Number(d.guestCount),
    phone: d.phone,
    eventDate: d.eventDate,
    startTime: d.startTime,
    endTime: d.endTime,
    location: { address: d.address, city: d.city },
    contactPreference: d.contactPreference,
    items: Object.entries(d.selected || {}).map(([service, sel]) => ({
      service, packageId: sel.packageId, quantity: sel.quantity,
    })),
  });

  // Create the booking from explicit values, so it works for both a live submit
  // and a post-login resume (which can't rely on freshly-set state).
  const createAndGo = async (d) => {
    setError("");
    setBusy(true);
    try {
      const { booking } = await api.createBooking(payloadFrom(d));
      // Pay now → checkout.
      if (d.contactPreference === "pay") {
        navigate(`/checkout/${booking._id}`);
        return;
      }
      // Talk on WhatsApp → open a chat to our business number, pre-filled with
      // all the booking details (same-tab nav opens the WhatsApp app on mobile).
      if (d.contactPreference === "whatsapp") {
        const link = bookingWhatsAppLink(booking, user);
        if (link) {
          window.location.href = link;
          return;
        }
      }
      // Callback (or no WhatsApp number configured) → just land in My Bookings.
      navigate("/bookings");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const submit = () => {
    const d = currentDraft();
    // Deferred auth: anyone can configure a booking; we only ask them to sign in
    // when they commit. Stash the draft so nothing is lost across the login hop.
    if (!user) {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...d, autoSubmit: true }));
      navigate("/login?next=/book");
      return;
    }
    createAndGo(d);
  };

  // After login/signup, restore the saved draft and — if they'd already hit
  // Confirm — finish creating the booking automatically (seamless resume).
  useEffect(() => {
    if (!catalog || !user) return;
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return;
    localStorage.removeItem(DRAFT_KEY);
    let d;
    try {
      d = JSON.parse(raw);
    } catch {
      return;
    }
    setOccasion(d.occasion || "");
    setGuestCount(d.guestCount ?? 100);
    setPhone(d.phone || "");
    setEventDate(d.eventDate || "");
    setStartTime(d.startTime || "");
    setEndTime(d.endTime || "");
    setAddress(d.address || "");
    setCity(d.city || "");
    setContactPreference(d.contactPreference || "pay");
    setSelected(d.selected || {});
    if (d.autoSubmit) createAndGo(d);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalog, user]);

  if (error && !catalog) return <div className="text-on-error-container">{error}</div>;
  if (!catalog) return <div className="text-on-surface-variant">Loading catalog…</div>;

  const timeValid = startTime && endTime && endTime > startTime;
  // Indian mobile: 10 digits (6-9 start), optional +91 / 91 prefix.
  const phoneValid = /^(\+?91)?[6-9]\d{9}$/.test(phone.replace(/[\s-]/g, ""));
  const canSubmit =
    occasion && eventDate && timeValid && phoneValid && address && Number(guestCount) > 0 && Object.keys(selected).length > 0;

  return (
    <div className="space-y-5 pb-28">
      <div>
        <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight">Book your artists</h1>
        <p className="font-body-md text-body-md text-on-surface-variant">
          Tap your choices — your price shows live below.
        </p>
      </div>

      <Section n="1" title="Occasion">
        <div className="flex flex-wrap gap-2">
          {catalog.occasions.map((o) => (
            <Chip key={o} active={occasion === o} onClick={() => setOccasion(o)}>
              {cap(o)}
            </Chip>
          ))}
        </div>
        <label className="block mt-4 text-label-md font-label-md text-on-surface-variant">Guest count</label>
        <input
          type="number"
          min="1"
          className="input mt-1 max-w-[160px]"
          value={guestCount}
          onChange={(e) => setGuestCount(e.target.value)}
        />
        <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
          Helps us plan — one dedicated artist will cover your event.
        </p>
      </Section>

      <Section n="2" title="Services & package">
        <div className="space-y-3">
          {Object.entries(catalog.services).map(([key, svc]) => {
            const sel = selected[key];
            return (
              <div
                key={key}
                className={`rounded-2xl border p-3 transition ${
                  sel ? "border-secondary bg-secondary/5" : "border-outline-variant/50"
                }`}
              >
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!sel}
                    onChange={() => toggleService(key)}
                    className="accent-secondary w-4 h-4"
                  />
                  <span className="font-label-lg text-label-lg text-primary">{svc.label}</span>
                  <span className="font-body-sm text-body-sm text-on-surface-variant">· {svc.pricingType}</span>
                  {(() => {
                    const st = statusFor(key);
                    if (!st) return null;
                    return (
                      <span
                        className={`ml-auto inline-flex items-center gap-1.5 text-label-sm font-label-md ${st.cls || ""}`}
                        style={st.style}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-current" />
                        {st.text}
                      </span>
                    );
                  })()}
                </label>
                {sel && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {Object.entries(svc.packages).map(([pid, pkg]) => (
                      <button
                        key={pid}
                        onClick={() => pickPackage(key, pid)}
                        className={`text-left rounded-xl border px-3 py-2 bg-surface-container-lowest cursor-pointer transition ${
                          sel.packageId === pid ? "border-secondary ring-1 ring-secondary/30" : "border-outline-variant/50"
                        }`}
                      >
                        <div className="font-label-md text-label-md text-on-surface">{pkg.label}</div>
                        <div className="text-secondary font-semibold">{RUPEE(pkg.price)}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Section>

      <Section n="3" title="Your details">
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="text-label-md font-label-md text-on-surface-variant">Event date</label>
            <input
              type="date"
              className="input mt-1"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
            />
          </div>
          <div>
            <label className="text-label-md font-label-md text-on-surface-variant">City</label>
            <input className="input mt-1" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Pune" />
          </div>
          <div>
            <label className="text-label-md font-label-md text-on-surface-variant">Start time</label>
            <input
              type="time"
              className="input mt-1"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
          </div>
          <div>
            <label className="text-label-md font-label-md text-on-surface-variant">End time</label>
            <input
              type="time"
              className="input mt-1"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
          </div>
        </div>

        {startTime && endTime && endTime <= startTime && (
          <p className="mt-2 font-body-sm text-body-sm text-error">End time must be after start time.</p>
        )}

        {eventDate && (
          <p className="mt-2 font-body-sm text-body-sm text-on-surface-variant">
            Availability for {shortDate(eventDate)} is shown on each service above. You can still book either way — we'll confirm your artists.
          </p>
        )}

        <label className="text-label-md font-label-md text-on-surface-variant mt-3 block">Mobile number</label>
        <input
          type="tel"
          inputMode="tel"
          className="input mt-1"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="10-digit mobile"
        />
        {phone && !phoneValid && (
          <p className="mt-1 font-body-sm text-body-sm text-error">Enter a valid 10-digit mobile number.</p>
        )}
        <p className="mt-1 font-body-sm text-body-sm text-on-surface-variant">
          We'll use this to confirm your booking and reach you about the event.
        </p>

        <label className="text-label-md font-label-md text-on-surface-variant mt-3 block">Address / venue</label>
        <input className="input mt-1" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Venue address" />

        <label className="text-label-md font-label-md text-on-surface-variant mt-4 block">How would you like to proceed?</label>
        <div className="flex flex-wrap gap-2 mt-1">
          {[
            ["pay", "Pay now"],
            ["whatsapp", "Talk on WhatsApp"],
            ["callback", "Request a callback"],
          ].map(([v, l]) => (
            <Chip key={v} active={contactPreference === v} onClick={() => setContactPreference(v)}>
              {l}
            </Chip>
          ))}
        </div>
      </Section>

      {error && (
        <div className="text-body-sm text-on-error-container bg-error-container rounded-xl px-3 py-2">{error}</div>
      )}

      <div className="fixed bottom-0 left-0 right-0 bg-surface-container-lowest border-t border-outline-variant/40 shadow-[0_-4px_20px_-6px_rgba(10,41,71,0.1)]">
        <div className="max-w-3xl mx-auto px-margin py-3 flex items-center justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-on-surface-variant">Total · fixed</div>
            <div className="font-headline-sm text-headline-sm text-primary">{RUPEE(total)}</div>
          </div>
          <button disabled={!canSubmit || busy} onClick={submit} className="btn-primary px-6 py-3">
            {busy ? "Booking…" : "Confirm booking →"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Section({ n, title, children }) {
  return (
    <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 shadow-[0_4px_20px_-6px_rgba(10,41,71,0.06)]">
      <div className="flex items-center gap-2 mb-3">
        <span className="w-6 h-6 rounded-lg bg-secondary-container text-on-secondary-container text-label-sm font-bold grid place-items-center">
          {n}
        </span>
        <h2 className="font-headline-sm text-headline-sm text-primary">{title}</h2>
      </div>
      {children}
    </div>
  );
}

function Chip({ active, children, ...props }) {
  return (
    <button
      {...props}
      className={`px-4 py-2 rounded-full border text-label-md font-label-md cursor-pointer transition ${
        active
          ? "border-secondary bg-secondary/10 text-secondary"
          : "border-outline-variant/60 bg-surface-container-lowest text-on-surface-variant"
      }`}
    >
      {children}
    </button>
  );
}
