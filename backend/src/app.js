import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import compression from "compression";
import rateLimit from "express-rate-limit";
import { doubleCsrf } from "csrf-csrf";
import authRoutes from "./modules/auth/auth.routes.js";
import bookingRoutes from "./modules/booking/booking.routes.js";
import adminRoutes from "./modules/admin/admin.routes.js";
import paymentRoutes from "./modules/payment/payment.routes.js";
import { webhook as razorpayWebhook } from "./modules/payment/payment.controller.js";
import artistRoutes from "./modules/artist/artist.routes.js";
import notFound from "./middleware/notFound.js";
import errorHandler from "./middleware/errorHandler.js";
import { CATALOG, OCCASIONS } from "./config/catalog.js";
import { getAvailability } from "./modules/availability/availability.service.js";
const app = express();
const isProd = process.env.NODE_ENV === "production";

// We sit behind one reverse proxy (Render) in production, so trust the first
// X-Forwarded-For hop — this makes req.ip (and thus rate limiting) use the real
// client IP instead of the proxy's.
app.set("trust proxy", 1);

// General per-IP limiter for the app's API (auth has its own stricter limiter).
// Generous enough for normal use, tight enough to stop scripted abuse / brute
// force. Very relaxed in dev so testing never locks you out.
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: isProd ? 600 : 100000,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many requests — please slow down and try again shortly." },
});

// --- Global middleware ---
app.use(helmet());          // secure HTTP headers (CSP, nosniff, hides X-Powered-By, etc.)
app.use(compression());     // gzip JSON/HTML responses — smaller payloads, faster loads

// --- CORS (credentialed) ---
// Allowed origins = CLIENT_URL (the canonical app URL, also used to build email
// links) + any extra comma-separated origins in CORS_ORIGINS (e.g. localhost
// while testing against a deployed backend, or prod + staging frontends).
// "*" is rejected when credentials:true, so we echo back the exact origin.
const allowedOrigins = [
    process.env.CLIENT_URL,
    ...(process.env.CORS_ORIGINS?.split(",") ?? []),
].map((o) => o?.trim()).filter(Boolean);

app.use(cors({
    origin(origin, cb) {
        // No Origin header = same-origin or a non-browser client (curl, webhooks) → allow.
        if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
        cb(null, false); // unknown origin: omit CORS headers (browser blocks), don't 500
    },
    credentials: true,
}));

// Razorpay webhook MUST see the raw, unparsed body to verify the HMAC signature,
// and it carries no cookie/CSRF (it's server-to-server). So it's mounted BEFORE
// express.json() and BEFORE the CSRF guard, with its own raw body parser.
app.post("/api/payments/webhook", express.raw({ type: "application/json" }), razorpayWebhook);

app.use(express.json({ limit: "10kb" }));   // parse JSON bodies, cap size to block large-payload DoS
app.use(cookieParser());

// --- CSRF (double-submit) ---
const { doubleCsrfProtection, generateCsrfToken } = doubleCsrf({
    getSecret: () => process.env.CSRF_SECRET,
    getSessionIdentifier: () => "",                      // required in v4 — constant: stateless app, no per-session binding yet
    cookieName: "csrfToken",
    cookieOptions: { sameSite: isProd ? "none" : "lax", secure: isProd }, // NOT httpOnly
    getCsrfTokenFromRequest: (req) => req.headers["x-csrf-token"],         // renamed from getTokenFromRequest in v4
});

// Frontend calls this once to get a token before any POST/PUT/DELETE
app.get("/api/csrf-token", (req, res) => {
    res.json({ csrfToken: generateCsrfToken(req, res) });
});

// --- Health check route ---
app.get("/api/health", (req, res) => {
    res.json({ status: "ok", message: "Server is running 🎨" });
});

// --- Public catalog (services, packages, prices) for the booking page ---
app.get("/api/catalog", (req, res) => {
    res.json({ occasions: OCCASIONS, services: CATALOG });
});

// --- Availability check: how many artists are free per service on a date ---
// Read-only / advisory (the "Check availability" button). Nothing is reserved.
app.get("/api/catalog/availability", apiLimiter, async (req, res, next) => {
    try {
        if (!req.query.date) return res.status(400).json({ message: "A date is required" });
        res.json(await getAvailability(req.query.date));
    } catch (err) {
        next(err);
    }
});

// --- Routes (csrf guard applies to state-changing requests; it skips GET/HEAD) ---
// The brute-force limiter lives on login/register inside authRoutes, not here,
// so frequent calls like GET /me don't burn the login budget.
app.use("/api/auth", doubleCsrfProtection, authRoutes);
app.use("/api/bookings", apiLimiter, doubleCsrfProtection, bookingRoutes);
app.use("/api/admin", doubleCsrfProtection, adminRoutes);
app.use("/api/payments", apiLimiter, doubleCsrfProtection, paymentRoutes);
app.use("/api/artist", apiLimiter, doubleCsrfProtection, artistRoutes);

app.use(notFound);                  // no route matched → JSON 404
app.use(errorHandler);              // MUST be last — after all routes

export default app;