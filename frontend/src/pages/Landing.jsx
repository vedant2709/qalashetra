import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import VerifyNudge from "../components/VerifyNudge";

// Each slide/card links to its dedicated Service Details page.
const serviceLink = (key) => `/services/${key}`;

// The brand USP carried on every hero slide.
const USP = "Led by trained art practitioners with a Fine Arts base";

// Hero carousel — 3 services for now. Each slide carries: the activity, the USP,
// and a call to action. Clicking a slide goes to its details page.
const SLIDES = [
  {
    key: "caricature",
    name: "Caricature",
    tagline: "Wedding favorite",
    blurb: "Fun, lightning-fast 3-minute personalized guest portraits as cherished keepsakes.",
    price: "₹7,000",
    cta: "Book caricature",
    img: "https://picsum.photos/seed/qala-caricature/1400/900",
  },
  {
    key: "doodle",
    name: "Doodle Station",
    tagline: "Live & playful",
    blurb: "Spontaneous collaborative doodle walls and canvases that capture your event's energy.",
    price: "₹9,000",
    cta: "Book doodle station",
    img: "https://picsum.photos/seed/qala-doodle/1400/900",
  },
  {
    key: "weddingpainting",
    name: "Wedding Painting",
    tagline: "Exclusive centerpiece",
    blurb: "Commemorate your sacred vows or cocktail gala live on stretched canvas.",
    price: "₹24,000",
    cta: "Book wedding painting",
    img: "https://picsum.photos/seed/qala-wedding/1400/900",
  },
];

// "Services we provided till now" stats bar.
const STATS = [
  { value: "50k+", label: "Smiles delivered" },
  { value: "30+", label: "Events done" },
  { value: "10+", label: "Collaborations" },
];

// Services section — 2×2 grid.
const SERVICE_CARDS = [
  {
    key: "caricature",
    name: "Caricature",
    blurb: "Lightning-fast personalized guest portraits drawn live at your venue.",
    img: "https://picsum.photos/seed/qala-card-caricature/800/600",
  },
  {
    key: "doodle",
    name: "Doodle Station",
    blurb: "Collaborative doodle walls and canvases bursting with colour and personality.",
    img: "https://picsum.photos/seed/qala-card-doodle/800/600",
  },
  {
    key: "weddingpainting",
    name: "Wedding Painting",
    blurb: "A timeless canvas painted live as your celebration unfolds.",
    img: "https://picsum.photos/seed/qala-card-wedding/800/600",
  },
  {
    name: "Up Coming Services",
    blurb: "Mehndi, nail glam bars, live calligraphy and more — joining the collective soon.",
    img: "https://picsum.photos/seed/qala-card-upcoming/800/600",
    comingSoon: true,
  },
];

const TESTIMONIALS = [
  {
    name: "Ananya & Rohit",
    role: "Wedding, Jaipur",
    quote:
      "The caricature artist was the highlight of our sangeet — guests queued all night and everyone left with a keepsake. Flawless from booking to setup.",
    img: "https://picsum.photos/seed/qala-person-1/120/120",
  },
  {
    name: "Priya Nair",
    role: "Corporate Gala, Bengaluru",
    quote:
      "Booked a live painting station in minutes. The artist arrived early, was wonderfully professional, and the finished canvas now hangs in our office.",
    img: "https://picsum.photos/seed/qala-person-2/120/120",
  },
  {
    name: "Karan Mehta",
    role: "Birthday, Mumbai",
    quote:
      "Transparent pricing, verified artists, zero stress. Qalashetra made the whole celebration feel effortless and genuinely special.",
    img: "https://picsum.photos/seed/qala-person-3/120/120",
  },
];

// About Us — the team. Swap `img` with real square/portrait headshots (4:5 works best).
const TEAM = [
  {
    name: "Aarav Sharma",
    role: "Founder & Lead Artist",
    bio: "Fine Arts graduate with 10+ years painting live at weddings and galas across India.",
    img: "https://picsum.photos/seed/qala-team-1/500/640",
    instagram: "#",
    linkedin: "#",
  },
  {
    name: "Meera Iyer",
    role: "Creative Director",
    bio: "Shapes every on-stage experience and mentors the collective's caricature and doodle artists.",
    img: "https://picsum.photos/seed/qala-team-2/500/640",
    instagram: "#",
    linkedin: "#",
  },
  {
    name: "Dev Kapoor",
    role: "Events & Partnerships Lead",
    bio: "Runs logistics, vetting, and artist dispatch so every booking arrives flawless and on time.",
    img: "https://picsum.photos/seed/qala-team-3/500/640",
    instagram: "#",
    linkedin: "#",
  },
];

export default function Landing() {
  const { user } = useAuth();
  // Where the account link/avatar should go: logged-out → login, else their area
  const account = user ? (user.role === "admin" ? "/admin" : "/bookings") : "/login";

  // ---- Hero carousel (infinite loop via cloned edge slides) ----
  // Track layout: [cloneOfLast, ...real slides, cloneOfFirst].
  // index 0 = clone of last, 1..n = real, n+1 = clone of first.
  const n = SLIDES.length;
  const EXT = [SLIDES[n - 1], ...SLIDES, SLIDES[0]];
  const [index, setIndex] = useState(1);
  const [anim, setAnim] = useState(true);
  const active = (((index - 1) % n) + n) % n; // which real slide the dots highlight

  const next = useCallback(() => { setAnim(true); setIndex((i) => i + 1); }, []);
  const prev = useCallback(() => { setAnim(true); setIndex((i) => i - 1); }, []);
  const goTo = useCallback((i) => { setAnim(true); setIndex(i + 1); }, []);

  useEffect(() => {
    const t = setInterval(() => { setAnim(true); setIndex((i) => i + 1); }, 5000);
    return () => clearInterval(t);
  }, []);

  // When the track lands on a clone, snap (animation off) to the matching real
  // slide. Guard against child hover/scale transitions bubbling up here, and
  // clamp with >=/<= so the index can never run away into empty space.
  const handleEnd = (e) => {
    if (e.target !== e.currentTarget || e.propertyName !== "transform") return;
    if (index >= n + 1) {
      setAnim(false);
      setIndex(1);
    } else if (index <= 0) {
      setAnim(false);
      setIndex(n);
    }
  };

  // Re-enable the transition on the next frame after a silent snap.
  useEffect(() => {
    if (anim) return;
    const id = requestAnimationFrame(() => setAnim(true));
    return () => cancelAnimationFrame(id);
  }, [anim]);

  return (
    <div className="bg-surface text-on-surface min-h-screen">
      {/* Header: Logo | Nav Links | Login */}
      <header className="fixed top-0 w-full z-50 bg-surface/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(10,41,71,0.04)]">
        <div className="h-20 max-w-7xl mx-auto px-margin md:px-margin-lg flex items-center justify-between gap-space-md">
          <span className="font-headline-sm text-headline-sm text-primary tracking-tight">Qalashetra</span>
          <nav className="hidden lg:flex items-center gap-space-lg">
            <a className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-colors" href="#services">Services</a>
            <a className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-colors" href="#testimonials">Testimonials</a>
            <a className="font-label-md text-label-md text-on-surface-variant hover:text-on-surface transition-colors" href="#about">About Us</a>
          </nav>
          <div className="flex items-center gap-space-md">
            <Link className="hidden sm:inline-block font-label-md text-label-md text-on-surface-variant hover:text-primary transition-colors" to={account}>
              {user ? (user.role === "admin" ? "Admin" : "My Bookings") : "Login"}
            </Link>
            <Link className="hidden sm:flex h-12 px-space-lg rounded-full bg-secondary text-on-secondary font-label-md text-label-md items-center justify-center shadow-[0_4px_20px_-2px_rgba(10,41,71,0.06)] hover:brightness-95 transition-all" to="/services">Book an artist</Link>
            <Link to={account} title={user?.name || "Account"} className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="w-full pt-20 bg-surface">
        <VerifyNudge />
        <div className="flex flex-col w-full">
          {/* ─── Hero: services slider ─── */}
          <section className="w-full px-margin md:px-margin-lg pt-6 md:pt-8">
            <div className="relative max-w-7xl mx-auto rounded-3xl overflow-hidden shadow-[0_16px_48px_-12px_rgba(10,41,71,0.18)] min-h-[460px] md:min-h-[560px]">
              {/* Slide track */}
              <div
                className={`flex h-full will-change-transform ${anim ? "transition-transform duration-[900ms] ease-[cubic-bezier(0.76,0,0.24,1)]" : ""}`}
                style={{ transform: `translateX(-${index * 100}%)`, minHeight: "inherit" }}
                onTransitionEnd={handleEnd}
              >
                {EXT.map((s, i) => (
                  <Link
                    key={i}
                    to={serviceLink(s.key)}
                    className="relative w-full shrink-0 flex items-center min-h-[460px] md:min-h-[560px] group"
                  >
                    <img src={s.img} alt={s.name} className="absolute inset-0 w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-r from-primary/95 via-primary/80 to-primary/40" />
                    <div className="absolute inset-0 bg-gradient-to-t from-primary/90 via-transparent to-transparent" />
                    <div className="relative z-10 max-w-2xl px-margin md:px-margin-lg pt-10 pb-24 md:py-12 flex flex-col gap-space-md">
                      {/* Activity label */}
                      <span className="inline-flex w-fit items-center gap-space-xs px-4 py-1.5 rounded-full bg-surface-container-high/20 border border-surface/30 backdrop-blur-md text-surface shadow-sm">
                        <span className="material-symbols-outlined text-[16px] text-secondary-fixed">auto_awesome</span>
                        <span className="font-label-md text-label-md tracking-wide">{s.tagline}</span>
                      </span>
                      {/* Activity */}
                      <h1 className="font-headline-xl text-headline-xl text-surface tracking-tight font-bold drop-shadow-md">
                        {s.name}
                      </h1>
                      <p className="font-body-lg text-body-lg text-surface/90 max-w-xl leading-relaxed">{s.blurb}</p>
                      {/* USP */}
                      <span className="inline-flex w-fit items-center gap-space-xs px-4 py-2 rounded-full bg-secondary-fixed/15 border border-secondary-fixed/40 backdrop-blur-md text-secondary-fixed shadow-sm">
                        <span className="material-symbols-outlined text-[18px]">school</span>
                        <span className="font-label-md text-label-md tracking-wide">{USP}</span>
                      </span>
                      {/* Call to action */}
                      <div className="flex items-center gap-space-md pt-2">
                        <span className="h-14 px-8 rounded-full bg-secondary text-on-secondary font-label-lg text-label-lg flex items-center gap-2 whitespace-nowrap shadow-[0_12px_24px_-6px_rgba(128,85,51,0.5)] group-hover:brightness-95 transition-all">
                          <span className="sm:hidden">Book Now</span>
                          <span className="hidden sm:inline">{s.cta}</span>
                          <span className="material-symbols-outlined text-[20px] group-hover:translate-x-1 transition-transform">arrow_forward</span>
                        </span>
                        <span className="text-surface">
                          <span className="block font-body-sm text-[11px] uppercase tracking-wider text-surface/70">Starting at</span>
                          <span className="font-headline-sm text-headline-sm text-surface">{s.price}</span>
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>

              {/* Controls — clustered bottom-right so they never cover the left content */}
              <div className="absolute bottom-5 right-4 md:right-6 z-20 flex items-center gap-3">
                <div className="flex items-center gap-2 mr-1">
                  {SLIDES.map((s, i) => (
                    <button
                      key={s.name}
                      type="button"
                      aria-label={`Go to ${s.name}`}
                      onClick={() => goTo(i)}
                      className={`h-2 rounded-full transition-all ${i === active ? "w-8 bg-secondary-fixed" : "w-2 bg-surface/60 hover:bg-surface/90"}`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  aria-label="Previous service"
                  onClick={prev}
                  className="w-10 h-10 rounded-full bg-surface/80 backdrop-blur-md text-primary flex items-center justify-center shadow-md hover:bg-surface transition"
                >
                  <span className="material-symbols-outlined text-[22px]">chevron_left</span>
                </button>
                <button
                  type="button"
                  aria-label="Next service"
                  onClick={next}
                  className="w-10 h-10 rounded-full bg-surface/80 backdrop-blur-md text-primary flex items-center justify-center shadow-md hover:bg-surface transition"
                >
                  <span className="material-symbols-outlined text-[22px]">chevron_right</span>
                </button>
              </div>
            </div>
          </section>

          {/* ─── Stats bar ─── */}
          <section className="w-full px-margin md:px-margin-lg pt-8 md:pt-12">
            <div className="max-w-7xl mx-auto rounded-2xl bg-surface-container-low/70 shadow-[0_4px_20px_-2px_rgba(10,41,71,0.05)] px-6 py-6 md:py-8">
              <p className="text-center font-label-sm text-label-sm uppercase tracking-widest text-secondary font-bold mb-5">
                Services we've provided till now
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-outline-variant/40">
                {STATS.map((st) => (
                  <div key={st.label} className="flex flex-col items-center justify-center gap-1 py-4 sm:py-2 px-4">
                    <span className="font-headline-xl text-headline-xl text-primary tracking-tight">{st.value}</span>
                    <span className="font-body-md text-body-md text-on-surface-variant">{st.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* ─── Services section (2×2 grid) ─── */}
          <section id="services" className="texture-grain w-full bg-surface-container-low/60 py-12 md:py-20 mt-8 md:mt-12">
            <div className="max-w-7xl mx-auto px-margin md:px-margin-lg">
              <div className="relative flex flex-col items-center text-center gap-space-xs mb-10">
                <div className="inline-flex items-center gap-2">
                  <span className="w-6 h-0.5 bg-secondary rounded-full" />
                  <span className="font-label-sm text-label-sm uppercase tracking-widest text-secondary font-bold">Curated Specialties</span>
                  <span className="w-6 h-0.5 bg-secondary rounded-full" />
                </div>
                <h2 className="font-headline-lg text-headline-lg text-primary tracking-tight">Our Services</h2>
                <Link
                  to="/services"
                  className="self-end mt-1 sm:mt-0 sm:self-auto sm:absolute sm:top-0 sm:right-0 inline-flex items-center gap-1 font-label-sm text-label-sm text-secondary hover:text-primary transition-colors group"
                >
                  <span>Explore More</span>
                  <span className="material-symbols-outlined text-[16px] group-hover:translate-x-0.5 transition-transform">arrow_forward</span>
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-lg">
                {SERVICE_CARDS.map((s) => {
                  const CardEl = s.comingSoon ? "div" : Link;
                  const cardProps = s.comingSoon ? {} : { to: serviceLink(s.key) };
                  return (
                  <CardEl
                    key={s.name}
                    {...cardProps}
                    className={`group bg-surface-container-lowest rounded-2xl overflow-hidden shadow-[0_4px_20px_-2px_rgba(10,41,71,0.05)] flex flex-col sm:flex-row transition-all ${s.comingSoon ? "" : "hover:shadow-[0_16px_36px_-6px_rgba(10,41,71,0.12)] hover:-translate-y-1"}`}
                  >
                    <div className="relative sm:w-2/5 h-44 sm:h-auto bg-surface-container overflow-hidden shrink-0">
                      <img
                        className={`w-full h-full object-cover transition-transform duration-500 ${s.comingSoon ? "grayscale-[0.4] opacity-80" : "group-hover:scale-105"}`}
                        alt={s.name}
                        src={s.img}
                      />
                      {s.comingSoon && (
                        <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-primary text-on-primary font-label-sm text-label-sm font-semibold shadow-sm">
                          Coming soon
                        </span>
                      )}
                    </div>
                    <div className="flex flex-col justify-center gap-space-sm p-6 flex-1">
                      <h3 className="font-headline-sm text-headline-sm text-primary">{s.name}</h3>
                      <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">{s.blurb}</p>
                      {!s.comingSoon && (
                        <span className="mt-1 inline-flex items-center gap-1 font-label-md text-label-md text-secondary group-hover:text-primary transition-colors">
                          View details
                          <span className="material-symbols-outlined text-[16px] group-hover:translate-x-1 transition-transform">chevron_right</span>
                        </span>
                      )}
                    </div>
                  </CardEl>
                  );
                })}
              </div>
            </div>
          </section>

          {/* ─── Testimonials ─── */}
          <section id="testimonials" className="w-full max-w-7xl mx-auto px-margin md:px-margin-lg py-12 md:py-20">
            <div className="flex flex-col items-center text-center gap-space-xs mb-10">
              <div className="inline-flex items-center gap-2">
                <span className="w-6 h-0.5 bg-secondary rounded-full" />
                <span className="font-label-sm text-label-sm uppercase tracking-widest text-secondary font-bold">Loved by hosts</span>
                <span className="w-6 h-0.5 bg-secondary rounded-full" />
              </div>
              <h2 className="font-headline-lg text-headline-lg text-primary tracking-tight">Testimonials</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
              {TESTIMONIALS.map((t) => (
                <figure key={t.name} className="bg-surface-container-lowest rounded-2xl p-6 shadow-[0_4px_20px_-2px_rgba(10,41,71,0.05)] flex flex-col gap-4">
                  <span className="material-symbols-outlined text-secondary text-[32px]">format_quote</span>
                  <blockquote className="font-body-md text-body-md text-on-surface-variant leading-relaxed flex-1">
                    "{t.quote}"
                  </blockquote>
                  <figcaption className="flex items-center gap-3 pt-2 border-t border-outline-variant/30">
                    <img src={t.img} alt={t.name} className="w-11 h-11 rounded-full object-cover" />
                    <div className="flex flex-col">
                      <span className="font-label-lg text-label-lg text-primary">{t.name}</span>
                      <span className="font-body-sm text-body-sm text-on-surface-variant">{t.role}</span>
                    </div>
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>

          {/* ─── About Us ─── */}
          <section id="about" className="w-full max-w-7xl mx-auto px-margin md:px-margin-lg py-12 md:py-20">
            {/* Intro */}
            <div className="flex flex-col items-center text-center gap-space-xs mb-12 max-w-3xl mx-auto">
              <div className="inline-flex items-center gap-2">
                <span className="w-6 h-0.5 bg-secondary rounded-full" />
                <span className="font-label-sm text-label-sm uppercase tracking-widest text-secondary font-bold">Who we are</span>
                <span className="w-6 h-0.5 bg-secondary rounded-full" />
              </div>
              <h2 className="font-headline-lg text-headline-lg text-primary tracking-tight">About Us</h2>
              <p className="font-body-lg text-body-lg text-on-surface-variant leading-relaxed">
                Qalashetra is India's premier collective of live event artists — led by trained practitioners with a
                Fine Arts base who turn celebrations into unforgettable, tactile experiences. Meet the people behind
                the brushstrokes.
              </p>
            </div>

            {/* Team */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-lg">
              {TEAM.map((m) => (
                <div
                  key={m.name}
                  className="group bg-surface-container-lowest rounded-2xl overflow-hidden shadow-[0_4px_20px_-2px_rgba(10,41,71,0.05)] hover:shadow-[0_16px_36px_-6px_rgba(10,41,71,0.12)] hover:-translate-y-1 transition-all flex flex-col"
                >
                  <div className="relative aspect-[4/5] bg-surface-container overflow-hidden">
                    <img
                      src={m.img}
                      alt={m.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-primary/50 to-transparent" />
                  </div>
                  <div className="p-6 flex flex-col items-center text-center gap-2">
                    <h3 className="font-headline-sm text-headline-sm text-primary">{m.name}</h3>
                    <span className="font-label-sm text-label-sm uppercase tracking-widest text-secondary font-bold">{m.role}</span>
                    <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed mt-1">{m.bio}</p>
                    <div className="flex items-center gap-2 pt-3">
                      <a
                        href={m.instagram}
                        aria-label={`${m.name} on Instagram`}
                        className="w-9 h-9 rounded-full bg-surface-container-high text-secondary flex items-center justify-center hover:bg-secondary hover:text-on-secondary transition-colors"
                      >
                        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="currentColor" aria-hidden="true">
                          <path d="M12 2.16c3.2 0 3.58.01 4.85.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.42.36 1.06.41 2.23.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.23-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.42.16-1.06.36-2.23.41-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-1.17-.05-1.8-.25-2.23-.41a3.7 3.7 0 0 1-1.38-.9 3.7 3.7 0 0 1-.9-1.38c-.16-.42-.36-1.06-.41-2.23C2.17 15.58 2.16 15.2 2.16 12s.01-3.58.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.42-.16 1.06-.36 2.23-.41C8.42 2.17 8.8 2.16 12 2.16Zm0 1.62c-3.15 0-3.52.01-4.76.07-1.15.05-1.77.24-2.19.41-.55.21-.94.47-1.35.88-.41.41-.67.8-.88 1.35-.17.42-.36 1.04-.41 2.19-.06 1.24-.07 1.61-.07 4.76s.01 3.52.07 4.76c.05 1.15.24 1.77.41 2.19.21.55.47.94.88 1.35.41.41.8.67 1.35.88.42.17 1.04.36 2.19.41 1.24.06 1.61.07 4.76.07s3.52-.01 4.76-.07c1.15-.05 1.77-.24 2.19-.41.55-.21.94-.47 1.35-.88.41-.41.67-.8.88-1.35.17-.42.36-1.04.41-2.19.06-1.24.07-1.61.07-4.76s-.01-3.52-.07-4.76c-.05-1.15-.24-1.77-.41-2.19a3.6 3.6 0 0 0-.88-1.35 3.6 3.6 0 0 0-1.35-.88c-.42-.17-1.04-.36-2.19-.41-1.24-.06-1.61-.07-4.76-.07Zm0 2.76a5.3 5.3 0 1 1 0 10.6 5.3 5.3 0 0 1 0-10.6Zm0 1.62a3.68 3.68 0 1 0 0 7.36 3.68 3.68 0 0 0 0-7.36Zm5.48-2.9a1.24 1.24 0 1 1 0 2.48 1.24 1.24 0 0 1 0-2.48Z" />
                        </svg>
                      </a>
                      <a
                        href={m.linkedin}
                        aria-label={`${m.name} on LinkedIn`}
                        className="w-9 h-9 rounded-full bg-surface-container-high text-secondary flex items-center justify-center hover:bg-secondary hover:text-on-secondary transition-colors"
                      >
                        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="currentColor" aria-hidden="true">
                          <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9h4v12H3V9Zm6 0h3.8v1.64h.05c.53-1 1.82-2.05 3.75-2.05 4.01 0 4.75 2.64 4.75 6.07V21h-4v-5.4c0-1.29-.02-2.95-1.8-2.95-1.8 0-2.08 1.4-2.08 2.85V21H9V9Z" />
                        </svg>
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>

      {/* ─── Footer ─── */}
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
        </div>
      </footer>

      {/* ─── Sub footer ─── */}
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
