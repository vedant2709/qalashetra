import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

const SERVICES = [
  {
    name: "Caricature",
    icon: "draw",
    badge: "Wedding favorite",
    badgeClass: "bg-secondary-container text-on-secondary-container",
    blurb: "Fun, lightning-fast 3-minute personalized guest portraits as cherished keepsakes.",
    price: "₹4,999",
    img: "https://lh3.googleusercontent.com/aida-public/AB6AXuDbMalFzRdtW5U9QB1zzzuLGpVVk83w-AtgpBDu_XLb06FDZbB40JtCrSR3bvwdhFqxCbemWKbvuBcAfmsdSqUdXFh_O-LXVUQXd_kXgWjYawSq1t5QmJK3_ipBgg0QLVuJrq-jgizHnXprELmmYXwv194C6UcGnfBCZVuU5dourJQmeBBe87mL4jwEj1EfAVN8KHvA25PNPjJkVblojzFEkq5gSEx9XYvgJikgHmY",
  },
  {
    name: "Mehndi Art",
    comingSoon: true,
    icon: "spa",
    badge: "Traditional & modern",
    badgeClass: "bg-surface-container-high text-primary",
    blurb: "Heritage bridal, Arabic, & chemical-free organic henna styling for all guests.",
    price: "₹3,499",
    img: "https://lh3.googleusercontent.com/aida-public/AB6AXuA0q2zxVHHTnanYe1TqS_RZzyUr2zqACT-egq9wcR5zOb7jVir8XeWCwEgTcHuNl6NBV3VVcoTtdjAB7-VzeU8Oc5n8aOAiYuaOZJtMUIkCc07UPaR9DQgr7uJnaH0YJyrgsJdhfXSbUMf79goD6_p1sDTxGWXSKLq-tOEkJY6zpaLM85_gKDxWarfIq3BQchJ9G0J4APl-5udXqQeU7LWXzxLz70zUgyw5Z0QntGk",
  },
  {
    name: "Nail Glam Bar",
    comingSoon: true,
    icon: "brush",
    badge: "Sangeet favorite",
    badgeClass: "bg-secondary-container text-on-secondary-container",
    blurb: "Express pop-up gel manicure bars, press-ons, glitter chrome, & quick extensions.",
    price: "₹2,999",
    img: "https://lh3.googleusercontent.com/aida-public/AB6AXuAGnrlhONDQ37fJPEInQ79Qkr8Z4xHRK8nzXIwqpLKoZBKu9jrDpJWr4FK5LM4kc0JslsYu1MpDJQloUNEoCwpYOd3uCWel-CGW-rKjbAdqECfatyqdcb7vG5YPXBaOQ0ME08p-CSpOegtIovwz_GXgJxL0dwo5xzASzXg_sUmgGlXu_LzJYwqyCUEp8Kf3KkXLosFRjmwfICgzi9RxHtJlDIKjkVngh4f1CCUguQo",
  },
  {
    name: "Live Painting",
    comingSoon: true,
    icon: "palette",
    badge: "Exclusive centerpiece",
    badgeClass: "bg-tertiary-fixed text-primary",
    blurb: "Commemorate your sacred vows or cocktail gala live on stretched canvas.",
    price: "₹14,999",
    img: "https://lh3.googleusercontent.com/aida-public/AB6AXuBu4j1ZfApFp_TjUef4jIWztD6sa82r4OdM9-0g24igNxPClznPyf-S-VORfzxfH5oLoRVFRPmXJ3c-FiZUGXIZw8s4afBxI2-cOOl0qcoaEh3h6IyMNfBR1w-ZjbKIIeDx2yxLpvgbQF9cPbaYDUyWlRSYfb8o4SOk5q7s-1Gf4yuiKSZTpbwkp0hsh3rgf0ZVsopmAR2tKQhRLaS4Rmw_G4UA0DQioX73UceeVak",
  },
];

const GUARANTEES = [
  {
    icon: "verified",
    title: "Rigorous Vetting",
    text: "Multi-stage portfolio cross-checking, hygiene safety protocol verification, and in-person artistry speed auditions before onboarding.",
  },
  {
    icon: "acute",
    title: "Punctuality & Standby",
    text: "Our 60-minute early setup pledge backed by live concierge dispatchers and city standby replacement artists on emergency call.",
  },
  {
    icon: "sentiment_very_satisfied",
    title: "100% Delight or Refund",
    text: "Escrow protection holds artist fees safely until 24 hours post-celebration, ensuring full alignment with your expectations.",
  },
];

export default function Landing() {
  const { user } = useAuth();
  // Where the account link/avatar should go: logged-out → login, else their area
  const account = user ? (user.role === "admin" ? "/admin" : "/bookings") : "/login";

  return (
    <div className="bg-surface text-on-surface min-h-screen">
      {/* Header */}
      <header className="fixed top-0 w-full z-50 bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(10,41,71,0.04)]">
        <div className="h-20 max-w-7xl mx-auto px-margin md:px-margin-lg flex items-center justify-between">
          <span className="font-headline-sm text-headline-sm text-primary tracking-tight">Qalashetra</span>
          <nav className="hidden lg:flex items-center gap-space-lg">
            <a className="text-primary font-bold" href="#">Artists</a>
            <a className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-colors" href="#">Services</a>
            <a className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-colors" href="#">How It Works</a>
            <a className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-colors" href="#">Our Guarantee</a>
          </nav>
          <div className="flex items-center gap-space-md">
            <Link className="hidden sm:inline-block font-label-md text-label-md text-on-surface-variant hover:text-primary transition-colors" to={account}>
              {user ? (user.role === "admin" ? "Admin" : "My Bookings") : "Login"}
            </Link>
            <Link className="hidden sm:flex h-12 px-space-lg rounded-full bg-secondary text-on-secondary font-label-md text-label-md items-center justify-center shadow-[0_4px_20px_-2px_rgba(10,41,71,0.06)] hover:brightness-95 transition-all" to="/book">Book an artist</Link>
            <Link to={account} title={user?.name || "Account"} className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="w-full pt-20 bg-surface">
        <div className="flex flex-col w-full">
          {/* Decorative divider — desktop only (saves vertical space on phones) */}
          <div className="w-full hidden sm:flex items-center justify-center py-6 px-margin md:px-margin-lg">
            <div className="w-full max-w-4xl flex items-center justify-center opacity-85">
              <svg className="w-full h-auto text-secondary max-h-16" fill="none" preserveAspectRatio="xMidYMid meet" viewBox="0 0 1000 120">
                <path d="M 220,70 L 780,70" stroke="currentColor" strokeLinecap="round" strokeWidth="2.5" />
                <path d="M 98,40 C 130,42 155,75 220,70 C 160,78 135,115 105,85 C 130,85 145,72 170,70 C 135,70 120,60 98,40 Z" fill="currentColor" />
                <path d="M 100,52 C 125,54 148,80 205,71 C 150,78 128,102 112,80 C 130,78 142,72 165,71 C 130,71 118,64 100,52 Z" fill="currentColor" opacity="0.85" />
                <path d="M 108,66 C 130,68 145,86 195,72 C 150,78 132,92 120,76 C 134,75 144,72 160,71 C 135,71 124,68 108,66 Z" fill="currentColor" opacity="0.7" />
                <path d="M 902,40 C 870,42 845,75 780,70 C 840,78 865,115 895,85 C 870,85 855,72 830,70 C 865,70 880,60 902,40 Z" fill="currentColor" />
                <path d="M 900,52 C 875,54 852,80 795,71 C 850,78 872,102 888,80 C 870,78 858,72 835,71 C 870,71 882,64 900,52 Z" fill="currentColor" opacity="0.85" />
                <path d="M 892,66 C 870,68 855,86 805,72 C 850,78 868,92 880,76 C 866,75 856,72 840,71 C 865,71 876,68 892,66 Z" fill="currentColor" opacity="0.7" />
              </svg>
            </div>
          </div>

          {/* Hero */}
          <section className="relative w-full overflow-hidden min-h-[520px] md:min-h-[640px] flex items-center justify-center py-14 md:py-20 px-margin md:px-margin-lg">
            <img
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuARxONfjdcxSXseiTYWIjIDj6kTHRorNJ7E_ddBAQs7cWpTOS9pxB_8fRHFCHtqnsDvoyYKrN5Ce7P2CgTx8XGwLi4jLqs-bHR8MLvUQLBg4aXaNj5PRCT6F_5SQjFAVc8VgPabR2NpoUGbn4Mlms_l_yVswDTOjvcYLo0jY75bvmcW5KIaom-Bgmyqo2S0OmJieW2n21tx5igvEe3JJuMZywoDnvYcaa5Ce21q6g4"
              alt="Elegant Indian celebration with live artists performing"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-primary/95 via-primary/80 to-primary/60 md:to-primary/40 backdrop-blur-[1px]" />
            <div className="absolute inset-0 bg-gradient-to-t from-primary via-transparent to-primary/50" />

            <div className="relative z-10 max-w-4xl mx-auto flex flex-col items-center text-center gap-space-md py-6">
              <div className="inline-flex items-center gap-space-xs px-4 py-1.5 rounded-full bg-surface-container-high/20 border border-surface/30 backdrop-blur-md text-surface shadow-sm">
                <span className="material-symbols-outlined text-[16px] text-secondary-fixed">auto_awesome</span>
                <span className="font-label-md text-label-md tracking-wide text-surface">India's Premier Event Artist Collective</span>
              </div>

              <h1 className="font-headline-xl text-headline-xl text-surface leading-tight md:text-[56px] md:leading-[64px] tracking-tight font-bold max-w-3xl drop-shadow-md">
                Artists for your{" "}
                <span className="relative inline-block">
                  celebration
                  <svg
                    className="absolute left-0 -bottom-1 w-full text-secondary-fixed"
                    height="14"
                    viewBox="0 0 300 16"
                    preserveAspectRatio="none"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M4,10 C70,3 150,14 200,7 C240,2 275,9 297,8 L296,13 C250,15 205,8 165,12 C110,18 58,8 5,15 Z" />
                  </svg>
                </span>{" "}
                — booked in minutes
              </h1>

              <p className="font-body-lg text-body-lg max-w-2xl leading-relaxed text-surface/90">
                Handpicked live caricature artists, intricate mehndi designers, certified nail stylists, live event
                painters, and bespoke tattoo masters curated for weddings, luxury galas, and milestones.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-space-sm sm:gap-space-md pt-2 w-full max-w-sm sm:max-w-none mx-auto">
                <Link to="/book" className="h-14 px-8 rounded-full bg-secondary text-on-secondary font-label-lg text-label-lg flex items-center justify-center gap-2 shadow-[0_12px_24px_-6px_rgba(128,85,51,0.5)] hover:brightness-95 active:scale-[0.98] transition-all sm:transform sm:hover:-translate-y-0.5">
                  <span>Book an artist</span>
                  <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
                </Link>
                <a href="#services" className="h-14 px-7 rounded-full bg-surface-container-lowest/20 backdrop-blur-md border border-surface/30 text-surface font-label-lg text-label-lg flex items-center justify-center gap-2 hover:bg-surface-container-lowest/30 active:scale-[0.98] transition-all">
                  <span className="material-symbols-outlined text-secondary-fixed text-[22px]">play_circle</span>
                  <span>Explore artists</span>
                </a>
              </div>

              <div className="pt-4 flex flex-wrap items-center justify-center gap-space-sm">
                {[
                  ["verified", "Verified artists"],
                  ["currency_rupee", "Fixed transparent pricing"],
                  ["workspace_premium", "Arrival guarantee"],
                ].map(([icon, label]) => (
                  <div key={label} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-lowest/15 backdrop-blur-md border border-surface/20 text-surface text-label-sm sm:text-label-md font-medium shadow-sm">
                    <span className="material-symbols-outlined text-secondary-fixed text-[16px] sm:text-[18px]">{icon}</span>
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Popular services */}
          <section id="services" className="texture-grain w-full bg-surface-container-low/60 py-12 md:py-20">
            <div className="max-w-7xl mx-auto px-margin md:px-margin-lg">
              <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-space-md">
                <div className="flex flex-col gap-space-xs">
                  <div className="inline-flex items-center gap-2">
                    <span className="w-6 h-0.5 bg-secondary rounded-full" />
                    <span className="font-label-sm text-label-sm uppercase tracking-widest text-secondary font-bold">Curated Specialties</span>
                  </div>
                  <h2 className="font-headline-lg text-headline-lg text-primary tracking-tight">Popular Live Event Services</h2>
                  <p className="font-body-md text-body-md text-on-surface-variant max-w-xl">
                    Choose authentic tactile art experiences crafted live at your venue with zero logistical friction.
                  </p>
                </div>
                <a href="#" className="inline-flex items-center gap-2 font-label-md text-label-md text-secondary hover:text-primary transition-colors group">
                  <span>View all 12 disciplines</span>
                  <span className="material-symbols-outlined text-[18px] group-hover:translate-x-1 transition-transform">arrow_forward</span>
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter">
                {SERVICES.map((s) => (
                  <div key={s.name} className={`group bg-surface-container-lowest rounded-2xl p-6 shadow-[0_4px_20px_-2px_rgba(10,41,71,0.05)] transition-all flex flex-col justify-between ${s.comingSoon ? "" : "hover:shadow-[0_16px_36px_-6px_rgba(10,41,71,0.12)] hover:-translate-y-1"}`}>
                    <div>
                      <div className="relative h-44 rounded-xl overflow-hidden mb-5 bg-surface-container">
                        <img className={`w-full h-full object-cover transition-transform duration-500 ${s.comingSoon ? "grayscale-[0.4] opacity-80" : "group-hover:scale-105"}`} alt={s.name} src={s.img} />
                        {s.comingSoon ? (
                          <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-primary text-on-primary font-label-sm text-label-sm font-semibold shadow-sm">
                            Coming soon
                          </span>
                        ) : (
                          <span className={`absolute top-3 left-3 px-3 py-1 rounded-full font-label-sm text-label-sm font-semibold shadow-sm ${s.badgeClass}`}>
                            {s.badge}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-headline-sm text-headline-sm text-primary">{s.name}</h3>
                        <span className="material-symbols-outlined text-secondary text-[24px]">{s.icon}</span>
                      </div>
                      <p className="font-body-sm text-body-sm text-on-surface-variant mb-6 line-clamp-2">{s.blurb}</p>
                    </div>
                    <div className="pt-4 flex items-center justify-between bg-surface/50 -mx-6 -mb-6 px-6 py-4 rounded-b-2xl">
                      <div>
                        <span className="font-body-sm text-on-surface-variant block text-[11px] uppercase tracking-wider">Starting at</span>
                        <span className="font-headline-sm text-headline-sm text-primary">{s.price}</span>
                      </div>
                      {s.comingSoon ? (
                        <span className="h-10 px-4 rounded-full bg-surface-container text-on-surface-variant font-label-md text-label-md flex items-center">Coming soon</span>
                      ) : (
                        <Link to="/book" className="h-10 px-4 rounded-full bg-primary text-on-primary font-label-md text-label-md flex items-center hover:bg-secondary transition-colors">Book</Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-10 p-5 rounded-2xl bg-surface-container-highest/60 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-secondary text-[24px]">ink_pen</span>
                  <span className="font-label-md text-label-md text-primary">Looking for Bespoke Tattoo Stations or Live Calligraphy Favors?</span>
                </div>
                <a href="#" className="font-label-md text-label-md text-secondary hover:text-primary transition-colors flex items-center gap-1 font-semibold">
                  Explore Custom Stations <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                </a>
              </div>
            </div>
          </section>

          {/* Guarantee */}
          <section className="w-full max-w-7xl mx-auto px-margin md:px-margin-lg py-12 md:py-24">
            <div className="relative rounded-3xl bg-surface-container-high/70 p-8 md:p-14 shadow-xl overflow-hidden">
              <div className="absolute -right-16 -bottom-16 w-80 h-80 rounded-full bg-secondary/10 blur-3xl pointer-events-none" />
              <div className="flex items-center gap-3 mb-6">
                <div className="px-4 py-1.5 rounded-full bg-secondary text-on-secondary font-label-sm text-label-sm uppercase tracking-widest font-semibold flex items-center gap-1.5 shadow-sm">
                  <span className="material-symbols-outlined text-[16px]">format_image_left</span>
                  <span>The Qalashetra Promise</span>
                </div>
                <span className="h-px flex-1 bg-secondary/20 hidden md:block" />
              </div>
              <div className="max-w-3xl mb-12">
                <h2 className="font-headline-lg text-headline-lg text-primary tracking-tight mb-4">
                  We audition, verify, and stand behind every single artisan.
                </h2>
                <p className="font-body-lg text-body-lg text-on-surface-variant leading-relaxed">
                  Celebrating milestones leaves zero room for compromises or no-shows. Here is our solemn tripartite
                  guarantee for your private event.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg mb-10">
                {GUARANTEES.map((g) => (
                  <div key={g.title} className="bg-surface-container-lowest p-6 rounded-2xl shadow-sm flex flex-col gap-3">
                    <div className="w-12 h-12 rounded-xl bg-surface-container-high flex items-center justify-center text-secondary">
                      <span className="material-symbols-outlined text-[28px]">{g.icon}</span>
                    </div>
                    <h3 className="font-headline-sm text-headline-sm text-primary">{g.title}</h3>
                    <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">{g.text}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-secondary/15">
                <div className="flex items-center gap-2 text-on-surface-variant font-body-sm text-body-sm">
                  <span className="material-symbols-outlined text-secondary text-[20px]">check_circle</span>
                  <span>Zero cancellation penalties up to 72 hours before call time.</span>
                </div>
                <a href="#" className="font-label-lg text-label-lg text-secondary hover:text-primary flex items-center gap-1 font-semibold transition-colors">
                  <span>Read our full guarantee policy</span>
                  <span className="material-symbols-outlined text-[20px]">east</span>
                </a>
              </div>
            </div>
          </section>
        </div>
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
                {["Master Artisans", "Celebration Specialties", "Concierge Booking", "Verified Artistry"].map((t) => (
                  <a key={t} className="font-body-sm text-body-sm text-on-surface-variant hover:text-secondary transition-colors" href="#">{t}</a>
                ))}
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
          <div className="pt-space-md flex flex-col md:flex-row items-center justify-between gap-space-md border-t border-outline-variant/40">
            <span className="font-body-sm text-body-sm text-on-surface-variant">© 2025 Qalashetra Luxury Arts. All rights reserved.</span>
            <div className="flex items-center gap-space-md">
              <a className="font-body-sm text-body-sm text-on-surface-variant hover:text-on-surface transition-colors" href="#">Privacy Policy</a>
              <a className="font-body-sm text-body-sm text-on-surface-variant hover:text-on-surface transition-colors" href="#">Terms of Service</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
