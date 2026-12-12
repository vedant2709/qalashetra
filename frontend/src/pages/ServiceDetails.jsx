import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth/AuthContext";
import PageLoader from "../components/PageLoader";
import VerifyNudge from "../components/VerifyNudge";

const RUPEE = (n) => "₹" + Number(n).toLocaleString("en-IN");
const fromPrice = (svc) => Math.min(...Object.values(svc.packages).map((p) => p.price));
const PRESELECT_KEY = "qala_preselect"; // carries {service, packageId} into /book

// Marketing copy per service (catalog only has labels/prices).
const SERVICE_META = {
  caricature: {
    tagline: "Live 3-minute personalized guest portraits.",
    long: "Our caricature artists capture your guests in fun, lightning-fast portraits drawn live at your venue — a playful keepsake everyone takes home. A crowd favourite at weddings, sangeets and corporate events.",
  },
  doodle: {
    tagline: "A live, collaborative doodle station for your guests.",
    long: "Our artists set up a live doodle station where guests collaborate on vibrant, playful artwork that captures your event's energy — an interactive centrepiece that keeps everyone engaged.",
  },
  weddingpainting: {
    tagline: "Your wedding painted live on canvas — a timeless keepsake.",
    long: "A trained fine-artist paints your wedding live on canvas (around 2–2.5 feet), capturing the moment in real time — a one-of-a-kind artwork to treasure long after the celebration.",
  },
};

const PRICING_TAG = {
  duration: "Flexible duration",
  people: "Priced by guest count",
  fixed: "Fixed package",
};

const HOW_IT_WORKS = [
  { icon: "inventory_2", title: "Pick a package", text: "Choose the option that fits your event size and budget." },
  { icon: "event", title: "Share event details", text: "Tell us your date, time, venue and guest count." },
  { icon: "payments", title: "Pay 40% advance", text: "Lock your date and dedicated artist instantly." },
  { icon: "palette", title: "Enjoy live art", text: "Your artist arrives early and creates live on-site." },
];

const shotImg = (key, i) => `https://picsum.photos/seed/qala-${key}-${i}/1200/800`;
const SHOT_IDS = [1, 2, 3, 4, 5];

// Generic placeholder inclusions — replace with real per-package inclusions later.
const inclusionsFor = (pkg) => [pkg.label, "Dedicated professional artist", "All materials & setup included", "Travel within city included"];

export default function ServiceDetails() {
  const { key } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const account = user ? (user.role === "admin" ? "/admin" : "/bookings") : "/login";

  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState("");
  const [shot, setShot] = useState(0);

  useEffect(() => {
    api.catalog().then(setCatalog).catch((e) => setError(e.message));
  }, []);

  const svc = catalog?.services?.[key];
  const meta = SERVICE_META[key] || {};
  const soon = svc?.comingSoon;
  const packages = svc ? Object.entries(svc.packages) : [];
  const goShot = (i) => setShot((i + SHOT_IDS.length) % SHOT_IDS.length);

  const selectPackage = (packageId) => {
    if (soon) return;
    localStorage.setItem(PRESELECT_KEY, JSON.stringify({ service: key, packageId }));
    // Remember where we came from so /book can offer a Back button.
    localStorage.setItem("qala_book_from", `/services/${key}`);
    navigate("/book", { state: { from: `/services/${key}` } });
  };

  return (
    <div className="bg-surface text-on-surface min-h-screen">
      {/* Header */}
      <header className="fixed top-0 w-full z-50 bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(10,41,71,0.04)]">
        <div className="h-20 max-w-7xl mx-auto px-margin md:px-margin-lg flex items-center justify-between gap-space-md">
          <Link to="/" className="font-headline-sm text-headline-sm text-primary tracking-tight">Qalashetra</Link>
          <nav className="hidden lg:flex items-center gap-space-lg">
            <Link className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-colors" to="/services">Services</Link>
            <a className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-colors" href="/#testimonials">Testimonials</a>
            <a className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-colors" href="/#about">About Us</a>
          </nav>
          <div className="flex items-center gap-space-md">
            <Link className="hidden sm:inline-block font-label-md text-label-md text-on-surface-variant hover:text-primary transition-colors" to={account}>
              {user ? (user.role === "admin" ? "Admin" : "My Bookings") : "Login"}
            </Link>
            <Link className="hidden sm:flex h-12 px-space-lg rounded-full bg-secondary text-on-secondary font-label-md text-label-md items-center justify-center shadow-[0_4px_20px_-2px_rgba(10,41,71,0.06)] hover:brightness-95 transition-all" to="/services">All services</Link>
            <Link to={account} title={user?.name || "Account"} className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="w-full pt-20 pb-24 md:pb-0">
        <VerifyNudge />
        {/* Not found / error */}
        {error && !catalog && (
          <div className="max-w-7xl mx-auto px-margin md:px-margin-lg pt-10">
            <div className="text-body-md text-on-error-container bg-error-container rounded-xl px-4 py-3">{error}</div>
          </div>
        )}
        {!catalog && !error && <div className="pt-10"><PageLoader fullscreen={false} /></div>}
        {catalog && !svc && (
          <div className="max-w-3xl mx-auto px-margin md:px-margin-lg pt-16 text-center">
            <h1 className="font-headline-lg text-headline-lg text-primary mb-2">Service not found</h1>
            <p className="font-body-md text-body-md text-on-surface-variant mb-6">We couldn't find that service.</p>
            <Link to="/services" className="btn-primary">Browse all services</Link>
          </div>
        )}

        {catalog && svc && (
          <>
            {/* Breadcrumb */}
            <div className="max-w-7xl mx-auto px-margin md:px-margin-lg pt-6 font-label-sm text-label-sm text-on-surface-variant">
              <Link to="/" className="hover:text-primary transition-colors">Home</Link>
              <span className="mx-1.5">/</span>
              <Link to="/services" className="hover:text-primary transition-colors">Services</Link>
              <span className="mx-1.5">/</span>
              <span className="text-primary font-semibold">{svc.label}</span>
            </div>

            {/* 1. Gallery */}
            <section className="max-w-7xl mx-auto px-margin md:px-margin-lg pt-6">
              <div className="relative rounded-3xl overflow-hidden shadow-[0_16px_48px_-12px_rgba(10,41,71,0.18)] bg-surface-container aspect-[16/10] md:aspect-[16/7]">
                {SHOT_IDS.map((id, i) => (
                  <img
                    key={id}
                    src={shotImg(key, id)}
                    alt={`${svc.label} work ${i + 1}`}
                    className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${i === shot ? "opacity-100" : "opacity-0"}`}
                  />
                ))}
                <button type="button" aria-label="Previous photo" onClick={() => goShot(shot - 1)} className="absolute left-3 md:left-5 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-surface/80 backdrop-blur-md text-primary flex items-center justify-center shadow-md hover:bg-surface transition">
                  <span className="material-symbols-outlined">chevron_left</span>
                </button>
                <button type="button" aria-label="Next photo" onClick={() => goShot(shot + 1)} className="absolute right-3 md:right-5 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-surface/80 backdrop-blur-md text-primary flex items-center justify-center shadow-md hover:bg-surface transition">
                  <span className="material-symbols-outlined">chevron_right</span>
                </button>
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2">
                  {SHOT_IDS.map((id, i) => (
                    <button key={id} type="button" aria-label={`Photo ${i + 1}`} onClick={() => setShot(i)} className={`h-2 rounded-full transition-all ${i === shot ? "w-8 bg-secondary-fixed" : "w-2 bg-surface/60 hover:bg-surface/90"}`} />
                  ))}
                </div>
              </div>
              {/* Thumbnails */}
              <div className="grid grid-cols-5 gap-2 md:gap-3 mt-3">
                {SHOT_IDS.map((id, i) => (
                  <button key={id} type="button" onClick={() => setShot(i)} className={`relative aspect-[4/3] rounded-xl overflow-hidden border-2 transition ${i === shot ? "border-secondary" : "border-transparent opacity-80 hover:opacity-100"}`}>
                    <img src={shotImg(key, id)} alt={`${svc.label} thumbnail ${i + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
              <p className="mt-3 font-body-sm text-body-sm text-on-surface-variant text-center">Real work by our {svc.label} artists.</p>
            </section>

            {/* 2. Title + description */}
            <section className="max-w-7xl mx-auto px-margin md:px-margin-lg pt-10 md:pt-14">
              <div className="max-w-3xl flex flex-col gap-space-sm">
                {soon && (
                  <span className="w-fit px-3 py-1 rounded-full bg-primary text-on-primary font-label-sm text-label-sm font-semibold">Coming soon</span>
                )}
                <h1 className="font-headline-xl text-headline-xl text-primary tracking-tight">{svc.label}</h1>
                <p className="font-body-lg text-body-lg text-on-surface-variant leading-relaxed">{meta.long || meta.tagline}</p>
                <div className="flex flex-wrap gap-2 mt-2">
                  {[["schedule", PRICING_TAG[svc.pricingType] || "Flexible"], ["person", "1 dedicated artist"], ["brush", "Live on-site"]].map(([icon, label]) => (
                    <span key={label} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-container-high text-on-surface-variant font-label-sm text-label-sm">
                      <span className="material-symbols-outlined text-secondary text-[16px]">{icon}</span>
                      {label}
                    </span>
                  ))}
                </div>
                <div className="mt-3">
                  {soon ? (
                    <span className="inline-flex h-14 px-8 rounded-full bg-surface-container text-on-surface-variant font-label-lg text-label-lg items-center">Coming soon</span>
                  ) : (
                    <a href="#packages" className="inline-flex h-14 px-8 rounded-full bg-secondary text-on-secondary font-label-lg text-label-lg items-center gap-2 shadow-[0_12px_24px_-6px_rgba(128,85,51,0.5)] hover:brightness-95 transition-all">
                      <span>Book Now</span>
                      <span className="material-symbols-outlined text-[20px]">arrow_downward</span>
                    </a>
                  )}
                </div>
              </div>
            </section>

            {/* 3. How it works */}
            <section className="texture-grain w-full bg-surface-container-low/60 py-12 md:py-16 mt-12 md:mt-16">
              <div className="max-w-7xl mx-auto px-margin md:px-margin-lg">
                <div className="flex flex-col items-center text-center gap-space-xs mb-10">
                  <div className="inline-flex items-center gap-2">
                    <span className="w-6 h-0.5 bg-secondary rounded-full" />
                    <span className="font-label-sm text-label-sm uppercase tracking-widest text-secondary font-bold">Simple & stress-free</span>
                    <span className="w-6 h-0.5 bg-secondary rounded-full" />
                  </div>
                  <h2 className="font-headline-lg text-headline-lg text-primary tracking-tight">How It Works</h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg">
                  {HOW_IT_WORKS.map((s, i) => (
                    <div key={s.title} className="relative bg-surface-container-lowest rounded-2xl p-6 shadow-[0_4px_20px_-2px_rgba(10,41,71,0.05)] flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <span className="w-12 h-12 rounded-xl bg-surface-container-high flex items-center justify-center text-secondary">
                          <span className="material-symbols-outlined text-[26px]">{s.icon}</span>
                        </span>
                        <span className="font-headline-lg text-headline-lg text-surface-dim/60">{i + 1}</span>
                      </div>
                      <h3 className="font-headline-sm text-headline-sm text-primary">{s.title}</h3>
                      <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">{s.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* 4. Packages */}
            <section id="packages" className="max-w-7xl mx-auto px-margin md:px-margin-lg py-12 md:py-16 scroll-mt-24">
              <div className="flex flex-col items-center text-center gap-space-xs mb-10">
                <div className="inline-flex items-center gap-2">
                  <span className="w-6 h-0.5 bg-secondary rounded-full" />
                  <span className="font-label-sm text-label-sm uppercase tracking-widest text-secondary font-bold">Choose your option</span>
                  <span className="w-6 h-0.5 bg-secondary rounded-full" />
                </div>
                <h2 className="font-headline-lg text-headline-lg text-primary tracking-tight">Packages</h2>
              </div>

              <div className={`grid gap-gutter-lg ${packages.length >= 3 ? "sm:grid-cols-2 lg:grid-cols-3" : packages.length === 2 ? "sm:grid-cols-2 max-w-3xl mx-auto" : "max-w-md mx-auto"}`}>
                {packages.map(([pid, pkg], i) => {
                  const popular = packages.length >= 3 && i === 1;
                  return (
                    <div key={pid} className={`relative bg-surface-container-lowest rounded-2xl p-6 flex flex-col shadow-[0_4px_20px_-2px_rgba(10,41,71,0.05)] ${popular ? "ring-2 ring-secondary" : "border border-outline-variant/40"}`}>
                      {popular && (
                        <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-secondary text-on-secondary font-label-sm text-label-sm font-semibold shadow-sm">Most popular</span>
                      )}
                      <h3 className="font-headline-sm text-headline-sm text-primary">{pkg.label}</h3>
                      <div className="mt-2 mb-4">
                        <span className="font-headline-xl text-headline-xl text-primary">{RUPEE(pkg.price)}</span>
                      </div>
                      <ul className="flex flex-col gap-2.5 mb-6 flex-1">
                        {inclusionsFor(pkg).map((inc) => (
                          <li key={inc} className="flex items-start gap-2 font-body-sm text-body-sm text-on-surface">
                            <span className="material-symbols-outlined text-secondary text-[18px] mt-0.5">check_circle</span>
                            <span>{inc}</span>
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        disabled={soon}
                        onClick={() => selectPackage(pid)}
                        className={`w-full h-12 rounded-full font-label-md text-label-md transition-all ${
                          soon
                            ? "bg-surface-container text-on-surface-variant cursor-not-allowed"
                            : popular
                            ? "bg-secondary text-on-secondary hover:brightness-95"
                            : "bg-primary text-on-primary hover:bg-secondary"
                        }`}
                      >
                        {soon ? "Coming soon" : "Select"}
                      </button>
                    </div>
                  );
                })}
              </div>
              <p className="mt-6 text-center font-body-sm text-body-sm text-on-surface-variant">
                Selecting a package carries it into your booking — you'll add event details next.
              </p>
            </section>
          </>
        )}
      </main>

      {/* Sticky mobile book bar */}
      {catalog && svc && !soon && (
        <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface-container-lowest/95 backdrop-blur-xl border-t border-outline-variant/40 shadow-[0_-4px_20px_-6px_rgba(10,41,71,0.1)] safe-bottom">
          <div className="px-margin py-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-on-surface-variant">Starting at</div>
              <div className="font-headline-sm text-headline-sm text-primary">{RUPEE(fromPrice(svc))}</div>
            </div>
            <a href="#packages" className="btn-primary px-6 py-3 text-base">Book Now →</a>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="w-full bg-surface-container-low shadow-[0_1px_8px_rgba(10,41,71,0.04)] pt-space-xl pb-space-lg">
        <div className="max-w-7xl mx-auto px-margin md:px-margin-lg">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-gutter-lg pb-space-xl">
            <div className="md:col-span-1 flex flex-col gap-space-sm">
              <span className="font-headline-sm text-headline-sm text-primary tracking-tight">Qalashetra</span>
              <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
                The premier marketplace curating world-class visual and body artisans for unforgettable luxury
                celebrations and grand milestones.
              </p>
            </div>
            <div className="flex flex-col gap-space-sm">
              <h4 className="font-headline-sm text-headline-sm text-primary">Discover</h4>
              <div className="flex flex-col gap-space-xs">
                <Link className="font-body-sm text-body-sm text-on-surface-variant hover:text-secondary transition-colors" to="/services">All Services</Link>
                <a className="font-body-sm text-body-sm text-on-surface-variant hover:text-secondary transition-colors" href="/#testimonials">Testimonials</a>
                <a className="font-body-sm text-body-sm text-on-surface-variant hover:text-secondary transition-colors" href="/#about">About Us</a>
              </div>
            </div>
            <div className="flex flex-col gap-space-sm">
              <h4 className="font-headline-sm text-headline-sm text-primary">Trust &amp; Safety</h4>
              <div className="flex flex-col gap-space-xs">
                {[["verified", "Vetted Artisans"], ["security", "Escrow Protection"], ["event_available", "Arrival Guarantee"]].map(([icon, t]) => (
                  <span key={t} className="font-body-sm text-body-sm text-on-surface-variant flex items-center gap-space-xs">
                    <span className="material-symbols-outlined text-secondary text-[18px]">{icon}</span> {t}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-space-sm">
              <h4 className="font-headline-sm text-headline-sm text-primary">For Artists</h4>
              <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
                Showcase your craft to distinguished hosts across the globe.
              </p>
              <Link className="font-label-md text-label-md text-secondary hover:text-primary transition-colors" to="/login">Apply as an Artisan →</Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Sub footer */}
      <div className="w-full bg-primary text-on-primary">
        <div className="max-w-7xl mx-auto px-margin md:px-margin-lg py-space-md flex flex-col md:flex-row items-center justify-between gap-space-sm">
          <span className="font-body-sm text-body-sm text-on-primary/80">© 2026 Qalashetra Luxury Arts. All rights reserved.</span>
          <div className="flex items-center gap-space-md">
            <a className="font-body-sm text-body-sm text-on-primary/80 hover:text-on-primary transition-colors" href="#">Privacy Policy</a>
            <a className="font-body-sm text-body-sm text-on-primary/80 hover:text-on-primary transition-colors" href="#">Terms of Service</a>
          </div>
        </div>
      </div>
    </div>
  );
}
