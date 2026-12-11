import { useEffect, useMemo, useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth/AuthContext";
import { bookingWhatsAppLink } from "../lib/whatsapp";
import PageLoader from "../components/PageLoader";

const RUPEE = (n) => "₹" + Number(n).toLocaleString("en-IN");
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const shortDate = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const DRAFT_KEY = "qala_booking_draft"; // carries the config through login
const PRESELECT_KEY = "qala_preselect"; // {service, packageId} chosen on a Service Details page

// Human-friendly icon + one-liner per service (keeps the internal pricingType
// jargon out of the UI).
const SERVICE_META = {
  caricature: { icon: "draw", tagline: "Live 3-minute guest portraits" },
  doodle: { icon: "gesture", tagline: "Live collaborative doodle station" },
  weddingpainting: { icon: "palette", tagline: "Your wedding painted live on canvas" },
};
const fromPrice = (svc) => Math.min(...Object.values(svc.packages).map((p) => p.price));

export default function Book() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  // Where the user came from (a Service Details page), for the Back button.
  const [backTo, setBackTo] = useState(() => location.state?.from || null);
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
  const [editingServices, setEditingServices] = useState(false); // expand the picker on /book

  // Advisory, auto-fetched availability for the chosen date. Shown as a status
  // pill on each service card (Available / Limited / Not available). Not enforced.
  const [availability, setAvailability] = useState(null); // { [service]: {label,total,remaining,available} }
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    api.catalog().then(setCatalog).catch((e) => setError(e.message));
  }, []);

  // Fallback for the Back button if navigation state was lost (e.g. refresh).
  useEffect(() => {
    if (!backTo) {
      const stored = localStorage.getItem("qala_book_from");
      if (stored) setBackTo(stored);
    }
    localStorage.removeItem("qala_book_from");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A package pre-selected on a Service Details page (service + packageId),
  // applied for everyone (logged in or not) so the choice carries into the flow.
  // A full draft resume (post-login) takes precedence and skips this.
  useEffect(() => {
    if (!catalog) return;
    if (localStorage.getItem(DRAFT_KEY)) return;
    const raw = localStorage.getItem(PRESELECT_KEY);
    if (!raw) return;
    localStorage.removeItem(PRESELECT_KEY);
    try {
      const { service, packageId } = JSON.parse(raw);
      const svc = catalog.services[service];
      if (!svc || svc.comingSoon) return;
      const pid = svc.packages[packageId] ? packageId : Object.keys(svc.packages)[0];
      setSelected((prev) => ({ ...prev, [service]: { packageId: pid, quantity: 1 } }));
    } catch {
      // ignore a malformed preselect
    }
  }, [catalog]);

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
    guestCount: Number(d.guestCount) || 50,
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
  if (!catalog) return <PageLoader fullscreen={false} />;

  const timeValid = startTime && endTime && endTime > startTime;
  // Indian mobile: 10 digits (6-9 start), optional +91 / 91 prefix.
  const phoneValid = /^(\+?91)?[6-9]\d{9}$/.test(phone.replace(/[\s-]/g, ""));
  const hasSelection = Object.keys(selected).length > 0;
  const showPicker = !hasSelection || editingServices; // summary when a selection exists
  const canSubmit = hasSelection && occasion && eventDate && timeValid && phoneValid && address;

  // Tells the user exactly what's left before they can proceed.
  const nextStepHint =
    !hasSelection ? "Choose a service"
      : !occasion ? "Pick an occasion"
      : !eventDate ? "Choose your event date"
      : !timeValid ? "Add a valid start & end time"
      : !phoneValid ? "Add your mobile number"
      : !address ? "Add the venue address"
      : null;

  const ctaLabel =
    contactPreference === "whatsapp" ? "Continue on WhatsApp"
      : contactPreference === "callback" ? "Request callback"
      : "Review & pay";

  return (
    <div className="space-y-5 pb-28">
      {backTo && (
        <Link
          to={backTo}
          className="inline-flex items-center gap-1 text-label-md font-label-md text-on-surface-variant hover:text-primary transition-colors"
        >
          <span className="material-symbols-outlined text-[18px]">arrow_back</span>
          Back to service
        </Link>
      )}
      <div>
        <h1 className="font-headline-lg text-headline-lg text-primary tracking-tight">Book your artists</h1>
        <p className="font-body-md text-body-md text-on-surface-variant">
          Tap your choices — your price shows live below.
        </p>
      </div>

      {!showPicker && (
        <Section n="1" title="Your selection">
          <div className="space-y-2">
            {Object.entries(selected).map(([key, sel]) => {
              const svc = catalog.services[key];
              const pkg = svc.packages[sel.packageId];
              const meta = SERVICE_META[key] || {};
              return (
                <div key={key} className="flex items-center gap-3 rounded-xl border border-secondary/30 bg-secondary/[0.04] p-3.5">
                  <span className="w-11 h-11 rounded-xl grid place-items-center shrink-0 bg-secondary text-on-secondary">
                    <span className="material-symbols-outlined text-[24px]">{meta.icon || "palette"}</span>
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-label-lg text-label-lg text-primary">{svc.label}</span>
                    <span className="block text-body-sm text-on-surface-variant">{pkg.label}</span>
                  </span>
                  <span className="font-label-lg text-label-lg text-primary shrink-0">{RUPEE(pkg.price)}</span>
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => setEditingServices(true)}
              className="inline-flex items-center gap-1 mt-1 text-label-md font-label-md text-secondary hover:text-primary transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">edit</span> Change
            </button>
          </div>
        </Section>
      )}

      {showPicker && (
      <Section n="1" title="Choose your service">
        <div className="space-y-3">
          {Object.entries(catalog.services).map(([key, svc]) => {
            const meta = SERVICE_META[key] || {};

            // Not launched yet → a non-selectable "Coming soon" card.
            if (svc.comingSoon) {
              return (
                <div key={key} className="rounded-2xl border border-outline-variant/40 p-3.5 flex items-center gap-3 opacity-70">
                  <span className="w-11 h-11 rounded-xl grid place-items-center shrink-0 bg-surface-container text-on-surface-variant">
                    <span className="material-symbols-outlined text-[24px]">{meta.icon || "palette"}</span>
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="font-label-lg text-label-lg text-on-surface-variant">{svc.label}</span>
                    <span className="block text-body-sm text-on-surface-variant truncate">{meta.tagline}</span>
                  </span>
                  <span className="shrink-0 text-label-sm font-label-md px-3 py-1.5 rounded-full bg-surface-container text-on-surface-variant border border-outline-variant/50">
                    Coming soon
                  </span>
                </div>
              );
            }

            const sel = selected[key];
            const st = statusFor(key);
            return (
              <div
                key={key}
                className={`rounded-2xl border overflow-hidden transition ${
                  sel ? "border-secondary ring-1 ring-secondary/25 bg-secondary/[0.04]" : "border-outline-variant/50"
                }`}
              >
                {/* Tap the whole row to add / remove the service */}
                <button
                  type="button"
                  onClick={() => toggleService(key)}
                  className="w-full flex items-center gap-3 p-3.5 text-left select-none active:scale-[0.99] transition"
                >
                  <span className={`w-11 h-11 rounded-xl grid place-items-center shrink-0 transition-colors ${sel ? "bg-secondary text-on-secondary" : "bg-secondary-container/60 text-on-secondary-container"}`}>
                    <span className="material-symbols-outlined text-[24px]">{meta.icon || "palette"}</span>
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="flex items-center gap-2 flex-wrap">
                      <span className="font-label-lg text-label-lg text-primary">{svc.label}</span>
                      {st && (
                        <span className={`inline-flex items-center gap-1 text-label-sm ${st.cls || ""}`} style={st.style}>
                          <span className="w-1.5 h-1.5 rounded-full bg-current" />
                          {st.text}
                        </span>
                      )}
                    </span>
                    <span className="block text-body-sm text-on-surface-variant truncate">{meta.tagline}</span>
                  </span>
                  <span className="text-right shrink-0">
                    <span className="block text-[10px] uppercase tracking-wider text-on-surface-variant">from</span>
                    <span className="font-label-lg text-label-lg text-primary">{RUPEE(fromPrice(svc))}</span>
                  </span>
                  <span className={`w-7 h-7 rounded-full grid place-items-center shrink-0 border transition-colors ${sel ? "bg-secondary border-secondary text-on-secondary" : "border-outline-variant text-on-surface-variant"}`}>
                    <span className="material-symbols-outlined text-[18px]">{sel ? "check" : "add"}</span>
                  </span>
                </button>

                {sel && (
                  <div className="px-3.5 pb-3.5 pt-1 space-y-2">
                    <div className="text-label-sm text-on-surface-variant">Pick a package</div>
                    {Object.entries(svc.packages).map(([pid, pkg]) => {
                      const active = sel.packageId === pid;
                      return (
                        <button
                          key={pid}
                          onClick={() => pickPackage(key, pid)}
                          className={`w-full flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left select-none transition active:scale-[0.99] ${
                            active ? "border-secondary bg-secondary/5 ring-1 ring-secondary/30" : "border-outline-variant/50 bg-surface-container-lowest"
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <span className={`w-5 h-5 rounded-full border grid place-items-center shrink-0 ${active ? "border-secondary" : "border-outline-variant"}`}>
                              {active && <span className="w-2.5 h-2.5 rounded-full bg-secondary" />}
                            </span>
                            <span className="font-label-md text-label-md text-on-surface">{pkg.label}</span>
                          </span>
                          <span className="font-semibold text-secondary">{RUPEE(pkg.price)}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {hasSelection && (
          <button type="button" onClick={() => setEditingServices(false)} className="btn-primary mt-4">
            Done
          </button>
        )}
      </Section>
      )}

      <Section n="2" title="Event details">
        <label className="block text-label-md font-label-md text-on-surface-variant mb-2">Occasion</label>
        <div className="flex flex-wrap gap-2">
          {catalog.occasions.map((o) => (
            <Chip key={o} active={occasion === o} onClick={() => setOccasion(o)}>
              {cap(o)}
            </Chip>
          ))}
        </div>

        <div className="grid sm:grid-cols-2 gap-3 mt-4">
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

        <label className="text-label-md font-label-md text-on-surface-variant mt-3 block">
          Guest count <span className="font-normal text-on-surface-variant/70">(optional)</span>
        </label>
        <input
          type="number"
          min="1"
          className="input mt-1 max-w-[160px]"
          value={guestCount}
          onChange={(e) => setGuestCount(e.target.value)}
          placeholder="e.g. 100"
        />
        <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
          Helps us plan — one dedicated artist will cover your event.
        </p>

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

        <label className="text-label-md font-label-md text-on-surface-variant mt-5 block">How would you like to proceed?</label>
        <div className="space-y-2 mt-2">
          {[
            ["pay", "credit_card", "Pay now", "Pay 40% advance to confirm instantly"],
            ["whatsapp", "chat", "Talk on WhatsApp", "Chat with our team about your event"],
            ["callback", "call", "Request a callback", "We'll call you to finalise the details"],
          ].map(([v, icon, title, sub]) => {
            const active = contactPreference === v;
            return (
              <button
                key={v}
                type="button"
                onClick={() => setContactPreference(v)}
                className={`w-full flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left select-none transition active:scale-[0.99] ${
                  active ? "border-secondary bg-secondary/5 ring-1 ring-secondary/30" : "border-outline-variant/50"
                }`}
              >
                <span className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 ${active ? "bg-secondary text-on-secondary" : "bg-surface-container text-on-surface-variant"}`}>
                  <span className="material-symbols-outlined text-[22px]">{icon}</span>
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block font-label-md text-label-md text-primary">{title}</span>
                  <span className="block text-body-sm text-on-surface-variant">{sub}</span>
                </span>
                <span className={`w-5 h-5 rounded-full border grid place-items-center shrink-0 ${active ? "border-secondary" : "border-outline-variant"}`}>
                  {active && <span className="w-2.5 h-2.5 rounded-full bg-secondary" />}
                </span>
              </button>
            );
          })}
        </div>
      </Section>

      {error && (
        <div className="text-body-sm text-on-error-container bg-error-container rounded-xl px-3 py-2">{error}</div>
      )}

      <div className="fixed bottom-0 left-0 right-0 z-40 bg-surface-container-lowest/95 backdrop-blur-xl border-t border-outline-variant/40 shadow-[0_-4px_20px_-6px_rgba(10,41,71,0.1)] safe-bottom">
        {nextStepHint && (
          <div className="max-w-3xl mx-auto px-margin pt-2">
            <p className="text-center text-body-sm text-on-surface-variant">
              <span className="material-symbols-outlined text-[15px] align-[-2px] text-secondary">arrow_upward</span>{" "}
              {nextStepHint}
            </p>
          </div>
        )}
        <div className="max-w-3xl mx-auto px-margin py-3 flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-on-surface-variant">Estimated total</div>
            <div className="font-headline-sm text-headline-sm text-primary">{RUPEE(total)}</div>
          </div>
          <button disabled={!canSubmit || busy} onClick={submit} className="btn-primary px-6 py-3 text-base">
            {busy ? "Please wait…" : `${ctaLabel} →`}
          </button>
        </div>
      </div>
    </div>
  );
}

function Section({ n, title, children }) {
  return (
    <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 shadow-[0_4px_20px_-6px_rgba(10,41,71,0.06)]">
      <div className="flex items-center gap-2.5 mb-4">
        <span className="w-7 h-7 rounded-lg bg-secondary-container text-on-secondary-container text-label-md font-bold grid place-items-center">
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
      className={`px-4 py-2.5 min-h-11 rounded-full border text-label-md font-label-md cursor-pointer select-none transition active:scale-[0.97] ${
        active
          ? "border-secondary bg-secondary/10 text-secondary font-semibold"
          : "border-outline-variant/60 bg-surface-container-lowest text-on-surface-variant"
      }`}
    >
      {children}
    </button>
  );
}
