/**
 * The service/price catalog — the server's single source of truth for what we
 * offer and what it costs. The client sends only *selections* (service +
 * packageId); the booking service reads prices from HERE and computes totals,
 * so prices can never be tampered with from the request body.
 *
 * To change prices or add a package: edit this file and redeploy. (A DB-backed
 * catalog with admin CRUD is the v2 upgrade.)
 */

export const OCCASIONS = ["wedding", "birthday", "corporate", "party"];

// Single-artist model: every booking is staffed by exactly one artist per
// service, regardless of guest count. (Kept for reference; no longer used to
// scale the team.)
export const GUESTS_PER_ARTIST = 50;

export const CATALOG = {
    caricature: {
        label: "Caricature",
        pricingType: "duration",   // Type A
        teamSized: false,          // single-artist model: one artist per booking
        packages: {
            mini_2h: { label: "Mini · 2 hrs", price: 2500 },
            half_4h: { label: "Half Day · 4 hrs", price: 4000 },
            full_8h: { label: "Full Day · 8 hrs", price: 10000 },
        },
    },
    livepainting: {
        label: "Live Painting",
        pricingType: "duration",   // Type A
        teamSized: false,          // single-artist model: one artist per booking
        comingSoon: true,          // not bookable yet — shown as "Coming soon"
        packages: {
            mini_2h: { label: "Mini · 2 hrs", price: 5000 },
            half_4h: { label: "Half Day · 4 hrs", price: 8000 },
            full_8h: { label: "Full Day · 8 hrs", price: 15000 },
        },
    },
    mehndi: {
        label: "Mehndi",
        pricingType: "people",     // Type B
        teamSized: false,          // the package itself covers "up to N people"
        comingSoon: true,
        packages: {
            upto_5: { label: "Up to 5 people", price: 2500 },
            upto_10: { label: "Up to 10 people", price: 4500 },
            upto_20: { label: "Up to 20 people", price: 8000 },
        },
    },
    nailart: {
        label: "Nail Art",
        pricingType: "people",     // Type B
        teamSized: false,
        comingSoon: true,
        packages: {
            upto_5: { label: "Up to 5 people", price: 1800 },
            upto_10: { label: "Up to 10 people", price: 3200 },
            upto_20: { label: "Up to 20 people", price: 6000 },
        },
    },
    bridalmehndi: {
        label: "Bridal Mehndi",
        pricingType: "fixed",      // Type C
        teamSized: false,
        comingSoon: true,
        packages: {
            bridal: { label: "Bridal · full hands & feet", price: 8000 },
        },
    },
};
