# Qalashetra — Work Log

A running summary of changes made in this session, grouped by area, with the key files touched. Use this to pick up context on another device.

> **Conventions:** Frontend = `frontend/src`, Backend = `backend/src`. Many changes are backend — **restart the backend** after pulling for them to take effect.

---

## ⚠️ Pending cleanup (do before going fully live)
- [ ] **Remove the ₹10 live-test package** — delete the `test10` line in `backend/src/config/catalog.js` (under `caricature.packages`).
- [ ] **Set `RAZORPAY_MODE=test`** in backend env for routine dev (flip to `live` only for real-money tests).

---

## 1. Landing page redesign (`frontend/src/pages/Landing.jsx`)
New section order: **Header → Hero services slider → Stats bar → Services (2×2) → Testimonials → About Us → Footer → Sub-footer.**
- **Hero = infinite auto-advancing carousel** (3 service slides). Smooth easing (`cubic-bezier(0.76,0,0.24,1)`, 900ms), clone-based infinite loop (no rewind-jump), controls clustered bottom-right so they don't cover left content. Each slide carries **Activity + USP ("Led by trained art practitioners with a Fine Arts base") + CTA** ("Book Now" on mobile, full label on desktop).
- **Stats bar**, **Services 2×2 grid** with corner "Explore More" link (responsive placement), **Testimonials**, **About Us with a 3-person team showcase** (photo / name / designation / bio / Instagram + LinkedIn inline-SVG icons — edit the `TEAM` array).
- Hero slides **and** service cards link to each service's detail page (`/services/:key`); the "Up Coming Services" card is non-clickable.
- Smooth in-page anchor scrolling added globally (`frontend/src/index.css`: `html { scroll-behavior:smooth; scroll-padding-top:5.5rem }`).

## 2. Services funnel (NEW pages)
Funnel: **Header "Book an Artist" / Landing "Explore More" → `/services` → `/services/:key` → Select package → `/book`.**
- **`frontend/src/pages/Services.jsx`** — all-services listing, fetches live catalog via `api.catalog()`, card grid, coming-soon handling.
- **`frontend/src/pages/ServiceDetails.jsx`** — gallery slider (placeholder images), description + tags + Book Now, **How It Works** (4 steps), **Packages** (from catalog; middle tier auto-"Most popular"; single-package centers), sticky mobile book-bar.
- **Select package** stores a pre-selection (`qala_preselect` in localStorage) + origin, then goes to `/book`.
- Routes added in `frontend/src/App.jsx` (`/services`, `/services/:key`).
- Placeholders to replace later: gallery images (`shotImg`), long descriptions (`SERVICE_META`), package inclusions (`inclusionsFor`).

## 3. Simplified `/book` (`frontend/src/pages/Book.jsx`)
- Removed the duplicate service picker when arriving pre-selected → shows a compact **"Your selection"** summary with **Change** (expands picker + Done).
- **Guest count is now optional** (defaults to 50 if blank on submit).
- Collapsed to 2 cards: Your selection + Event details.
- **Pre-select hook** applies `qala_preselect` for everyone (logged-in or not).
- **"← Back to service"** button returns to the originating details page (via nav state + localStorage fallback).

## 4. Catalog = 3 real services (`backend/src/config/catalog.js`)
| Service | Packages |
|---|---|
| Caricature | 3h ₹7,000 · 4h ₹9,000 · 5h ₹11,000 (+ temporary ₹10 test) |
| Doodle Station | 3h ₹9,000 · 4h ₹12,000 · 5h ₹15,000 |
| Wedding Painting | ₹24,000 (single, ~2–2.5 ft) |
- `Booking.js` service enum updated to `["caricature","doodle","weddingpainting"]`.
- Meta maps updated in `Book.jsx`, `Services.jsx`, `ServiceDetails.jsx`.

## 5. Checkout redesign (`frontend/src/pages/Checkout.jsx`)
- **Shows the service** (icon + name + package + price), event details with icons.
- **Visual 40/60 payment split** (bar + two cards: Pay now / After event).
- **Bug fixed:** advance/balance showed ₹0 — stored amounts default to `0`, and `0 ?? x` keeps `0`; now uses `amount > 0 ? stored : computed`.
- **Balance-mode:** `/checkout/:id` now also handles the post-event **balance** payment (detects `completed` + `advance_paid`), so the same URL is the shareable balance-pay link.
- **T&C gate** (see §12).

## 6. Balance payment flow
- Backend already supported `phase:"balance"` (Razorpay → `markBalancePaid` → `fully_paid`). No backend change needed.
- My Bookings already had an inline "Pay balance" button; Checkout extended for balance mode.
- **Policy:** balance payable only **after event is marked Completed** (unchanged backend rule, per decision).

## 7. Admin "Copy payment link" (`frontend/src/components/CopyPayLink.jsx`)
- Reusable button on admin booking rows (**AdminQueue** + **AdminLeads**): copies `https://<site>/checkout/<id>` to clipboard ("Copy advance/balance payment link").
- Advance gate relaxed in Checkout so **leads** (WhatsApp/callback) can also pay via a shared link.
- The link is login-gated; client logs in as the booking owner and pays. (See §16 for the redirect fix that makes this work.)

## 8. Email send counter (`backend/src/models/EmailLog.js`)
- Every successful `sendMail` logged with a **category**: `verification`, `advance_paid`, `artist_assigned`, `fully_paid`, `admin_lead`.
- `mailer.js` logs on send; **cash balance collection now also emails** the fully-paid receipt (previously silent).
- `GET /api/admin/email-stats` → total / today / this month / by-category / caps.
- **Admin Earnings page** shows an **Email usage** card with progress bars vs Resend caps (100/day, 3,000/month; amber "Approaching limit" at ≥80%).

## 9. Event completion detection
- Decision: **artist check-out is the signal; admin confirmation is the authority.** Covers the "artist had no network" case.
- **Admin "To confirm" nudge** (`AdminQueue.jsx`): flags bookings whose scheduled **end time has passed** but aren't completed — top banner + a "To confirm" filter tab + per-card amber highlight + emphasized "Mark completed".

## 10. Artist start/end flow (`frontend/src/pages/ArtistDashboard.jsx` + `backend/.../artist.service.js`)
- **Overdue-to-start** indicator (amber chip + "Running late — start now") once start time passes and gig still `assigned`.
- **End-of-gig prompt** once scheduled end passes while `in_progress`.
- **Overtime cap**: `endGig` caps `overtimeMinutes` at `MAX_OVERTIME_MINUTES` (180) so a forgotten check-out can't record absurd overtime (`backend/src/config/platform.js`).
- Reminders (pre-gig/overdue push) intentionally **not** built — email is the wrong channel/cost; do via **WhatsApp later**. In-app nudges cover the dashboard case now.

## 11. Same-day booking (`backend/src/modules/booking/booking.validation.js`)
- Event-date rule relaxed from "must be in the future" to **"today or later"** so same-day bookings (and testing the full flow) work.

## 12. Auth / Login redesign (`frontend/src/pages/Login.jsx`)
- **Login / Sign up tabs** (segmented control) + split layout with a branded visual panel (desktop).
- **Show/hide password** toggle.
- **Client default destination** after auth (no `?next=`) changed from `/book` → **Home `/`** (so they enter the funnel).
- **Register → dedicated verify screen** (`/verify-email`) with 6-digit code entry + resend + skip (`frontend/src/pages/VerifyEmail.jsx`).
- Verify nudge banner restyled (warm, on-brand) and now shown on marketing pages too for unverified clients (`frontend/src/components/VerifyNudge.jsx`); copy changed from "Verify your email to pay" → "Verify your email address."

## 13. Platform commission → 23% (`backend/src/config/platform.js`)
- `PLATFORM_COMMISSION_RATE = 0.23` (artist keeps 77%). All UI percentages/amounts derive from this constant — no hardcoded values.

## 14. Razorpay test/live toggle (`backend/src/config/razorpay.js`)
- `RAZORPAY_MODE=test|live` picks the active key set:
  - `RAZORPAY_TEST_KEY_ID/SECRET/WEBHOOK_SECRET`
  - `RAZORPAY_LIVE_KEY_ID/SECRET/WEBHOOK_SECRET`
  - Legacy `RAZORPAY_KEY_ID/SECRET/WEBHOOK_SECRET` still work as fallback.
- **Mismatch guard** warns loudly if mode/key don't agree (e.g. live key in test mode). Boot log shows active mode + masked key.
- `payment.service.js` now imports resolved keys instead of reading `process.env` directly.
- `.env.example` documents the new vars.
- **Live payments verified** end-to-end (₹4 captured). Settlement is automatic to the registered bank per the T+2 cycle (weekends/holidays skipped). **Artist payout (77%) is a separate manual step** — not auto-split (would need Razorpay Route).
- **Webhook** needs a public URL (deployed backend or ngrok); not required for testing since the browser `/verify` path confirms payment.

## 15. Terms & Conditions (NEW)
- **`frontend/src/components/TermsModal.jsx`** — reusable modal with the full 11-section policy (data in `TERMS_SECTIONS`). Opens scrolled to top, closes on Esc/backdrop/Got-it.
- **Checkout gate:** a required **"I agree to the Terms & Conditions"** checkbox disables the Pay button until checked.
- **Confirmation email includes the T&C:** `backend/src/utils/terms.js` (`termsHtml`/`termsText`) appended to `advancePaymentEmail` so the client gets a record of what they accepted (embedded in body, not a PDF).
- ⚠️ Terms text now lives in **two places** (frontend modal + backend `terms.js`) — keep in sync when editing.

## 16. Bug fix — protected link redirect (`frontend/src/components/ProtectedRoute.jsx`)
- Was redirecting logged-out users to `/login` with **no `?next=`**, so after login they landed on `/` instead of the page they opened.
- Now redirects to `/login?next=<original path+query>`, so a shared `/checkout/:id` link returns the user to checkout after login. (Also preserves query string.)

---

## Key decisions / policies agreed
- **Platform commission:** 23% (artist 77%).
- **Payment:** 40% non-refundable advance to confirm; 60% balance after the event.
- **Cancellation:** ≥7 days → 50% refund; <7 days → none. (In the T&C.)
- **Overtime:** ₹2,000/hr, up to +2 hours. (T&C; in-app overtime cap is 180 min.)
- **Email budget:** Resend free tier (100/day, 3,000/month) — ~4 emails per full client journey; watch the daily cap. Avoid email reminders; prefer WhatsApp later.
- **Completion authority:** admin confirmation (schedule-nudged), artist check-out as evidence.

## Ideas discussed, not yet built
- Admin "Live mode" badge in UI (guardrail for test vs live).
- Automatic "balance due" email/WhatsApp when an event is marked completed.
- WhatsApp gig reminders (pre-gig + overdue).
- Razorpay Route for automatic artist payout split.
- Recording T&C consent on the booking (`termsAcceptedAt` + version) for legal proof.
- Giving `AdminRoute`/`ArtistRoute` the same `?next=` redirect as ProtectedRoute.
- Single shared source for the terms text (currently duplicated FE/BE).
- Admin-side booking creation for call-in clients (no self-signup; email auto-verified).
