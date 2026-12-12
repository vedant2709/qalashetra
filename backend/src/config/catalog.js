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
            h3: { label: "3 hours", price: 7000 },
            h4: { label: "4 hours", price: 9000 },
            h5: { label: "5 hours", price: 11000 },
            // TEMPORARY — live Razorpay smoke test (40% advance = ₹4). DELETE after testing.
            test10: { label: "⚙️ Live test · ₹10", price: 10 },
        },
    },
    doodle: {
        label: "Doodle Station",
        pricingType: "duration",   // Type A
        teamSized: false,
        packages: {
            h3: { label: "3 hours", price: 9000 },
            h4: { label: "4 hours", price: 12000 },
            h5: { label: "5 hours", price: 15000 },
        },
    },
    weddingpainting: {
        label: "Wedding Painting",
        pricingType: "fixed",      // Type C
        teamSized: false,
        packages: {
            standard: { label: "Canvas · approx 2–2.5 ft", price: 24000 },
        },
    },
};
