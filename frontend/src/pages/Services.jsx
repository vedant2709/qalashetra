import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth/AuthContext";
import PageLoader from "../components/PageLoader";
import VerifyNudge from "../components/VerifyNudge";

const RUPEE = (n) => "₹" + Number(n).toLocaleString("en-IN");
const fromPrice = (svc) => Math.min(...Object.values(svc.packages).map((p) => p.price));

// Human-friendly tagline per service (keeps internal pricing jargon out of the UI).
const SERVICE_META = {
  caricature: { tagline: "Live 3-minute personalized guest portraits." },
  doodle: { tagline: "A live, collaborative doodle station for your guests." },
  weddingpainting: { tagline: "Your wedding painted live on canvas — a timeless keepsake." },
};
const imgFor = (key) => `https://picsum.photos/seed/qala-svc-${key}/800/600`;

const detailLink = (key) => `/services/${key}`;

export default function Services() {
  const { user } = useAuth();
  const account = user ? (user.role === "admin" ? "/admin" : "/bookings") : "/login";

  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.catalog().then(setCatalog).catch((e) => setError(e.message));
  }, []);

  const services = catalog ? Object.entries(catalog.services) : [];

  return (
    <div className="bg-surface text-on-surface min-h-screen">
      {/* Header (shared marketing chrome) */}
      <header className="fixed top-0 w-full z-50 bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(10,41,71,0.04)]">
        <div className="h-20 max-w-7xl mx-auto px-margin md:px-margin-lg flex items-center justify-between gap-space-md">
          <Link to="/" className="font-headline-sm text-headline-sm text-primary tracking-tight">Qalashetra</Link>
          <nav className="hidden lg:flex items-center gap-space-lg">
            <Link className="text-primary font-bold" to="/services">Services</Link>
            <a className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-colors" href="/#testimonials">Testimonials</a>
            <a className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-colors" href="/#about">About Us</a>
          </nav>
          <div className="flex items-center gap-space-md">
            <Link className="hidden sm:inline-block font-label-md text-label-md text-on-surface-variant hover:text-primary transition-colors" to={account}>
              {user ? (user.role === "admin" ? "Admin" : "My Bookings") : "Login"}
            </Link>
            <a className="hidden sm:flex h-12 px-space-lg rounded-full bg-secondary text-on-secondary font-label-md text-label-md items-center justify-center shadow-[0_4px_20px_-2px_rgba(10,41,71,0.06)] hover:brightness-95 transition-all" href="#all-services">Book an artist</a>
            <Link to={account} title={user?.name || "Account"} className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="w-full pt-20">
        <VerifyNudge />
        {/* Breadcrumb */}
        <div className="max-w-7xl mx-auto px-margin md:px-margin-lg pt-6">
          <Link to="/" className="inline-flex items-center gap-1 font-label-sm text-label-sm text-on-surface-variant hover:text-primary transition-colors">
            <span className="material-symbols-outlined text-[16px]">chevron_left</span>
            <span>Home</span>
          </Link>
        </div>

        {/* Page header */}
        <section className="max-w-7xl mx-auto px-margin md:px-margin-lg pt-6 pb-2">
          <div className="flex flex-col items-center text-center gap-space-xs max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2">
              <span className="w-6 h-0.5 bg-secondary rounded-full" />
              <span className="font-label-sm text-label-sm uppercase tracking-widest text-secondary font-bold">Curated Specialties</span>
              <span className="w-6 h-0.5 bg-secondary rounded-full" />
            </div>
            <h1 className="font-headline-xl text-headline-xl text-primary tracking-tight">Our Services</h1>
            <p className="font-body-lg text-body-lg text-on-surface-variant leading-relaxed">
              Live art experiences by trained practitioners with a Fine Arts base — pick a service to see real work, how it
              works, and packages.
            </p>
          </div>
        </section>

        {/* Services grid */}
        <section id="all-services" className="texture-grain w-full bg-surface-container-low/60 py-12 md:py-16 mt-8 scroll-mt-24">
          <div className="max-w-7xl mx-auto px-margin md:px-margin-lg">
            {error && !catalog && (
              <div className="text-body-md text-on-error-container bg-error-container rounded-xl px-4 py-3">{error}</div>
            )}

            {!catalog && !error && <PageLoader fullscreen={false} />}

            {catalog && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-lg">
                {services.map(([key, svc]) => {
                  const meta = SERVICE_META[key] || {};
                  const soon = svc.comingSoon;
                  const Card = soon ? "div" : Link;
                  const cardProps = soon ? {} : { to: detailLink(key) };
                  return (
                    <Card
                      key={key}
                      {...cardProps}
                      className={`group bg-surface-container-lowest rounded-2xl overflow-hidden shadow-[0_4px_20px_-2px_rgba(10,41,71,0.05)] flex flex-col ${
                        soon ? "opacity-75" : "hover:shadow-[0_16px_36px_-6px_rgba(10,41,71,0.12)] hover:-translate-y-1 transition-all"
                      }`}
                    >
                      <div className="relative h-44 bg-surface-container overflow-hidden">
                        <img
                          src={imgFor(key)}
                          alt={svc.label}
                          className={`w-full h-full object-cover transition-transform duration-500 ${soon ? "grayscale-[0.4]" : "group-hover:scale-105"}`}
                        />
                        {soon && (
                          <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-primary text-on-primary font-label-sm text-label-sm font-semibold shadow-sm">
                            Coming soon
                          </span>
                        )}
                      </div>
                      <div className="p-6 flex flex-col gap-space-sm flex-1">
                        <h3 className="font-headline-sm text-headline-sm text-primary">{svc.label}</h3>
                        <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed flex-1">{meta.tagline}</p>
                        <div className="pt-2 flex items-center justify-between">
                          {soon ? (
                            <span className="font-label-sm text-label-sm text-on-surface-variant">Launching soon</span>
                          ) : (
                            <span className="text-on-surface-variant">
                              <span className="block text-[10px] uppercase tracking-wider">from</span>
                              <span className="font-headline-sm text-headline-sm text-primary">{RUPEE(fromPrice(svc))}</span>
                            </span>
                          )}
                          {!soon && (
                            <span className="inline-flex items-center gap-1 font-label-md text-label-md text-secondary group-hover:text-primary transition-colors">
                              View details
                              <span className="material-symbols-outlined text-[16px] group-hover:translate-x-0.5 transition-transform">chevron_right</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </main>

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
