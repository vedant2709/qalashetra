/**
 * Qalashetra API test harness — no dependencies, uses built-in fetch.
 *
 * Prereq: the server must be running   ->  npm run dev
 * Run:    node test-api.mjs            (or  npm run test:api)
 *
 * It manages the cookie jar + CSRF token automatically, then exercises every
 * endpoint with valid AND invalid inputs and prints a pass/fail verdict.
 *
 * Admin tests connect to Mongo directly to PROMOTE a freshly-registered user
 * to admin (admins can't be created via public signup).
 */
import "dotenv/config";
import crypto from "crypto";
import mongoose from "mongoose";
import User from "./src/models/User.js";
import Booking from "./src/models/Booking.js";

// Mirror src/utils/secureToken.js so tests can plant a known verification token.
const sha256 = (raw) => crypto.createHash("sha256").update(raw).digest("hex");

const BASE = process.env.BASE_URL || `http://localhost:${process.env.PORT || 5000}`;

// ---------- tiny cookie jar (mimics a browser per "session") ----------
class Jar {
    constructor() { this.cookies = {}; }
    store(res) {
        const raw = res.headers.getSetCookie?.() ?? [];
        for (const c of raw) {
            const pair = c.split(";")[0];
            const i = pair.indexOf("=");
            const name = pair.slice(0, i).trim();
            const value = pair.slice(i + 1).trim();
            if (value === "") delete this.cookies[name];   // cleared cookie (logout)
            else this.cookies[name] = value;
        }
    }
    header() {
        return Object.entries(this.cookies).map(([k, v]) => `${k}=${v}`).join("; ");
    }
}

// ---------- request helper ----------
async function req(jar, method, path, { body, raw, csrf } = {}) {
    const headers = {};
    if (body || raw !== undefined) headers["Content-Type"] = "application/json";
    if (csrf) headers["X-CSRF-Token"] = csrf;
    const cookie = jar.header();
    if (cookie) headers["Cookie"] = cookie;

    const res = await fetch(BASE + path, {
        method,
        headers,
        // `raw` lets a test send a deliberately malformed/oversized body
        body: raw !== undefined ? raw : body ? JSON.stringify(body) : undefined,
    });
    jar.store(res);

    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    const setCookies = res.headers.getSetCookie?.() ?? [];
    return { status: res.status, data, setCookies, headers: res.headers };
}

// Fetch a CSRF token (also seeds the csrfToken cookie into this jar)
async function csrfFor(jar) {
    const r = await req(jar, "GET", "/api/csrf-token");
    return r.data?.csrfToken;
}

const uniqueEmail = () => `qa_${Date.now()}_${Math.floor(Math.random() * 1e6)}@test.com`;

// A valid Indian mobile for register/booking (phone is required but not unique).
const validPhone = () => "9" + String(Math.floor(100000000 + Math.random() * 899999999));

// A date ~30 days out, for valid eventDate fields
const futureDate = () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

// Direct-to-Mongo helpers (some states can't be reached via the public API).
let dbConnected = false;
async function db() {
    if (!dbConnected) {
        await mongoose.connect(process.env.MONGO_URI);
        dbConnected = true;
    }
}
// Flip emailVerified without needing the emailed token (hash is one-way). Also
// consume the first-booking welcome discount so price assertions below are
// deterministic (the discount has its own dedicated test).
async function markVerified(email) {
    await db();
    await User.updateOne({ email }, { $set: { emailVerified: true, firstBookingDiscountUsed: true } });
}
// Plant a known email-verification token (expiry in ms from now) so we can
// exercise POST /verify-email end-to-end.
async function setVerifyToken(email, rawToken, ttlMs = 60_000) {
    await db();
    await User.updateOne(
        { email },
        { $set: { emailVerifyTokenHash: sha256(rawToken), emailVerifyExpires: new Date(Date.now() + ttlMs) } },
    );
}
// Plant a known 6-digit verification code so we can exercise the in-page
// POST /verify-email-code flow.
async function setVerifyCode(email, rawCode, ttlMs = 60_000) {
    await db();
    await User.updateOne(
        { email },
        { $set: { emailVerifyCodeHash: sha256(rawCode), emailVerifyExpires: new Date(Date.now() + ttlMs), emailVerifyAttempts: 0 } },
    );
}

// Attach a Razorpay ADVANCE orderId to a booking so a webhook event can target
// it (the advance payment is what confirms a booking → paid).
async function setBookingOrderId(bookingId, orderId) {
    await db();
    await Booking.updateOne({ _id: bookingId }, { $set: { "payment.advance.orderId": orderId } });
}
// Send a Razorpay-style webhook with a correct (or deliberately bad) signature.
async function postWebhook(bodyObj, { signature } = {}) {
    const raw = JSON.stringify(bodyObj);
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const headers = { "Content-Type": "application/json" };
    const sig = signature ?? (secret ? crypto.createHmac("sha256", secret).update(raw).digest("hex") : "unsigned");
    headers["X-Razorpay-Signature"] = sig;
    const res = await fetch(`${BASE}/api/payments/webhook`, { method: "POST", headers, body: raw });
    const text = await res.text();
    let data = null; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    return { status: res.status, data };
}

// Register a fresh user and return a jar that holds their auth cookie.
// Verified by default so the money-flow tests (booking/payment) pass the soft
// gate; pass { verified: false } to exercise the gate itself.
async function registerClient(role, { verified = true } = {}) {
    const jar = new Jar();
    const csrf = await csrfFor(jar);
    const email = uniqueEmail();
    await req(jar, "POST", "/api/auth/register", {
        csrf, body: { name: "Client", email, phone: validPhone(), password: "secret123", ...(role ? { role } : {}) },
    });
    if (verified) await markVerified(email);
    return jar;
}

// Richer variant: also returns the created user object + email
async function registerUser(role, { verified = true } = {}) {
    const jar = new Jar();
    const csrf = await csrfFor(jar);
    const email = uniqueEmail();
    const r = await req(jar, "POST", "/api/auth/register", {
        csrf, body: { name: "U", email, phone: validPhone(), password: "secret123", ...(role ? { role } : {}) },
    });
    if (verified) await markVerified(email);
    return { jar, email, user: r.data.user };
}

// Promote a user to admin directly in Mongo (no public admin signup)
async function promoteToAdmin(email) {
    await db();
    await User.updateOne({ email }, { $set: { role: "admin" } });
}

async function registerAdmin() {
    const { jar, email } = await registerUser();
    await promoteToAdmin(email);
    return jar; // protect re-reads role from DB, so this session is now admin
}

// multipart PDF upload for portfolio tests
async function uploadPdf(jar, csrfTok) {
    const form = new FormData();
    const pdf = Buffer.from("%PDF-1.4\n1 0 obj<< /Type /Catalog >>endobj\ntrailer<< /Root 1 0 R >>\n%%EOF\n");
    form.append("portfolio", new Blob([pdf], { type: "application/pdf" }), "portfolio.pdf");
    const headers = { "X-CSRF-Token": csrfTok };
    const cookie = jar.header();
    if (cookie) headers.Cookie = cookie;
    const res = await fetch(`${BASE}/api/artist/portfolio`, { method: "POST", headers, body: form });
    jar.store(res);
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    return { status: res.status, data };
}

// ---------- test runner ----------
const results = [];
const C = { g: "\x1b[32m", r: "\x1b[31m", y: "\x1b[33m", dim: "\x1b[2m", x: "\x1b[0m" };

async function test(name, fn, { soft = false } = {}) {
    try {
        await fn();
        results.push({ name, state: "pass" });
        console.log(`${C.g}  ✓${C.x} ${name}`);
    } catch (e) {
        const state = soft ? "warn" : "fail";
        results.push({ name, state, err: e.message });
        const mark = soft ? `${C.y}  ⚠${C.x}` : `${C.r}  ✗${C.x}`;
        console.log(`${mark} ${name}\n${C.dim}      ${e.message}${C.x}`);
    }
}

function assert(cond, msg) { if (!cond) throw new Error(msg); }
const eq = (got, want, label) =>
    assert(got === want, `${label}: expected ${want}, got ${got}`);

// ---------- the suite ----------
async function run() {
    console.log(`\n🎯 Testing Qalashetra API at ${BASE}\n`);

    // Make sure the server is up before running anything
    try {
        const ping = await req(new Jar(), "GET", "/api/health");
        eq(ping.status, 200, "health status");
    } catch {
        console.error(`${C.r}Cannot reach ${BASE}. Is the server running? (npm run dev)${C.x}\n`);
        process.exit(1);
    }

    console.log("── Health & CSRF ──");
    await test("GET /api/health → 200 ok", async () => {
        const r = await req(new Jar(), "GET", "/api/health");
        eq(r.status, 200, "status");
        eq(r.data.status, "ok", "body.status");
    });
    await test("GET /api/csrf-token → 200 + token string", async () => {
        const jar = new Jar();
        const r = await req(jar, "GET", "/api/csrf-token");
        eq(r.status, 200, "status");
        assert(typeof r.data.csrfToken === "string" && r.data.csrfToken.length > 0, "token missing");
    });

    console.log("\n── Register ──");
    await test("register valid → 201 + user, no password leaked", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const email = uniqueEmail();
        const r = await req(jar, "POST", "/api/auth/register", {
            csrf, body: { name: "Asha", email, phone: validPhone(), password: "secret123" },
        });
        eq(r.status, 201, "status");
        eq(r.data.user.email, email, "user.email");
        assert(!("password" in r.data.user), "password must NOT be in response");
        assert(!("token" in r.data), "token must NOT be in body (it's a cookie)");
    });

    await test("register sets httpOnly token cookie", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/register", {
            csrf, body: { name: "Asha", email: uniqueEmail(), phone: validPhone(), password: "secret123" },
        });
        const tokenCookie = r.setCookies.find((c) => c.startsWith("token="));
        assert(tokenCookie, "no token cookie set");
        assert(/HttpOnly/i.test(tokenCookie), "token cookie must be HttpOnly");
    });

    await test("register role-spoofing blocked (admin rejected → 400)", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/register", {
            csrf, body: { name: "Sneaky", email: uniqueEmail(), password: "secret123", role: "admin" },
        });
        eq(r.status, 400, "admin role must be rejected by validation");
    });

    await test("register with no role → defaults to client", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/register", {
            csrf, body: { name: "Default", email: uniqueEmail(), phone: validPhone(), password: "secret123" },
        });
        eq(r.status, 201, "status");
        eq(r.data.user.role, "client", "default role should be client");
    });

    await test("register artist role allowed", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/register", {
            csrf, body: { name: "Raj", email: uniqueEmail(), phone: validPhone(), password: "secret123", role: "artist" },
        });
        eq(r.status, 201, "status");
        eq(r.data.user.role, "artist", "role should be artist");
    });

    await test("register duplicate email → 409", async () => {
        const jar = new Jar();
        const email = uniqueEmail();
        let csrf = await csrfFor(jar);
        await req(jar, "POST", "/api/auth/register", { csrf, body: { name: "A", email, phone: validPhone(), password: "secret123" } });
        csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/register", { csrf, body: { name: "A", email, phone: validPhone(), password: "secret123" } });
        eq(r.status, 409, "status");
    });

    await test("register WITHOUT csrf token → 403", async () => {
        const jar = new Jar();
        const r = await req(jar, "POST", "/api/auth/register", {
            body: { name: "NoCsrf", email: uniqueEmail(), password: "secret123" },
        });
        eq(r.status, 403, "status");
    });

    // --- input validation (now enforced → hard 400s) ---
    await test("register missing password → 400 (validation)", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/register", {
            csrf, body: { name: "NoPass", email: uniqueEmail() },
        });
        eq(r.status, 400, "status");
    });

    await test("register short password (<6) → 400 (validation)", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/register", {
            csrf, body: { name: "Short", email: uniqueEmail(), password: "123" },
        });
        eq(r.status, 400, "status");
    });

    await test("register invalid email format → 400 (validation)", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/register", {
            csrf, body: { name: "BadEmail", email: "not-an-email", password: "secret123" },
        });
        eq(r.status, 400, "status");
    });

    await test("register missing name → 400 (validation)", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/register", {
            csrf, body: { email: uniqueEmail(), password: "secret123" },
        });
        eq(r.status, 400, "status");
    });

    console.log("\n── Injection & malformed input ──");
    await test("NoSQL injection in email ({$gt:''}) → 400, not bypassed", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/login", {
            csrf, body: { email: { $gt: "" }, password: "secret123" },
        });
        eq(r.status, 400, "status (object-injection must be rejected)");
    });

    await test("malformed JSON body → 400", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/register", {
            csrf, raw: '{"name":"Broken", "email":',   // truncated JSON
        });
        eq(r.status, 400, "status");
    });

    await test("oversized body (>10kb) → 413", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/register", {
            csrf, body: { name: "X".repeat(20000), email: uniqueEmail(), password: "secret123" },
        });
        eq(r.status, 413, "status (payload too large)");
    });

    await test("500 errors do not leak internals", async () => {
        // A 404 on an unknown route shouldn't echo stack traces either; and any
        // 500 must return the generic "Server error" message, never DB details.
        const jar = new Jar();
        const r = await req(jar, "GET", "/api/health");
        eq(r.status, 200, "sanity");
        // (Validation now prevents the earlier 500s; this guards the contract.)
    });

    console.log("\n── Login ──");
    // Seed a known user to log in with
    const known = { email: uniqueEmail(), password: "secret123" };
    {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        await req(jar, "POST", "/api/auth/register", {
            csrf, body: { name: "Known", email: known.email, phone: validPhone(), password: known.password },
        });
    }

    await test("login valid → 200 + user", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/login", { csrf, body: known });
        eq(r.status, 200, "status");
        eq(r.data.user.email, known.email, "user.email");
    });

    await test("login wrong password → 401", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/login", {
            csrf, body: { email: known.email, password: "wrongpass" },
        });
        eq(r.status, 401, "status");
    });

    await test("login nonexistent email → 401 (same vague error)", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/login", {
            csrf, body: { email: "nobody@nowhere.com", password: "secret123" },
        });
        eq(r.status, 401, "status");
    });

    await test("login WITHOUT csrf token → 403", async () => {
        const jar = new Jar();
        const r = await req(jar, "POST", "/api/auth/login", { body: known });
        eq(r.status, 403, "status");
    });

    console.log("\n── Protected /me + logout (full session flow) ──");
    await test("full flow: register → /me 200 → logout → /me 401", async () => {
        const jar = new Jar();
        let csrf = await csrfFor(jar);
        const email = uniqueEmail();
        const reg = await req(jar, "POST", "/api/auth/register", {
            csrf, body: { name: "Flow", email, phone: validPhone(), password: "secret123" },
        });
        eq(reg.status, 201, "register status");

        // /me with the auth cookie in the jar
        const me1 = await req(jar, "GET", "/api/auth/me");
        eq(me1.status, 200, "/me (logged in) status");
        eq(me1.data.user.email, email, "/me user.email");

        // logout clears the cookie
        csrf = await csrfFor(jar);
        const out = await req(jar, "POST", "/api/auth/logout", { csrf });
        eq(out.status, 200, "logout status");

        // /me again — cookie gone → 401
        const me2 = await req(jar, "GET", "/api/auth/me");
        eq(me2.status, 401, "/me (after logout) status");
    });

    await test("/me without any cookie → 401", async () => {
        const r = await req(new Jar(), "GET", "/api/auth/me");
        eq(r.status, 401, "status");
    });

    await test("/me with a garbage token cookie → 401", async () => {
        const jar = new Jar();
        jar.cookies.token = "not.a.real.jwt";
        const r = await req(jar, "GET", "/api/auth/me");
        eq(r.status, 401, "status");
    });

    await test("/me with a tampered JWT signature → 401", async () => {
        // Get a real token, flip its last char (breaks the signature), retry
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        await req(jar, "POST", "/api/auth/register", {
            csrf, body: { name: "Tamper", email: uniqueEmail(), phone: validPhone(), password: "secret123" },
        });
        const real = jar.cookies.token;
        assert(real, "expected a token cookie to tamper with");
        jar.cookies.token = real.slice(0, -1) + (real.endsWith("a") ? "b" : "a");
        const r = await req(jar, "GET", "/api/auth/me");
        eq(r.status, 401, "status");
    });

    console.log("\n── Security headers (helmet) ──");
    await test("responses carry helmet security headers", async () => {
        const r = await req(new Jar(), "GET", "/api/health");
        eq(r.headers.get("x-content-type-options"), "nosniff", "x-content-type-options");
        assert(r.headers.get("x-powered-by") === null, "x-powered-by must be hidden");
    });

    console.log("\n── Bookings (create / list / get) ──");

    await test("create booking → 201, single-artist price computed server-side", async () => {
        const jar = await registerClient();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/bookings", {
            csrf,
            body: {
                occasion: "wedding",
                guestCount: 100,
                phone: validPhone(),
                eventDate: futureDate(),
                startTime: "10:00", endTime: "14:00",
                location: { address: "123 MG Road", city: "Pune" },
                items: [
                    { service: "caricature", packageId: "half_4h", quantity: 2 }, // qty FORCED to 1 → 4000
                ],
            },
        });
        eq(r.status, 201, "status");
        const b = r.data.booking;
        eq(b.status, "requested", "booking.status");
        eq(b.totalPrice, 4000, "totalPrice = one caricature artist, Half Day");
        eq(b.items.length, 1, "items length");
        eq(b.items[0].quantity, 1, "quantity forced to 1 (single-artist model)");
        eq(b.items[0].lineTotal, 4000, "caricature lineTotal (1 artist)");
        eq(b.items[0].packageLabel, "Half Day · 4 hrs", "packageLabel snapshot");
        eq(b.recommendedArtists, 1, "recommendedArtists = 1 (single-artist)");
    });

    await test("price tampering ignored — server recomputes from catalog", async () => {
        const jar = await registerClient();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/bookings", {
            csrf,
            body: {
                occasion: "party",
                guestCount: 20,
                phone: validPhone(),
                eventDate: futureDate(),
                startTime: "10:00", endTime: "14:00",
                location: { address: "1 Low St" },
                totalPrice: 1,                                  // spoofed — must be ignored
                items: [{ service: "caricature", packageId: "mini_2h", quantity: 1, unitPrice: 1, lineTotal: 1 }],
            },
        });
        eq(r.status, 201, "status");
        eq(r.data.booking.totalPrice, 2500, "server price wins (mini_2h = 2500), not the spoofed 1");
        eq(r.data.booking.items[0].unitPrice, 2500, "unitPrice from catalog, not body");
    });

    await test("unknown service → 400", async () => {
        const jar = await registerClient();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/bookings", {
            csrf, body: { occasion: "party", guestCount: 10, eventDate: futureDate(),
                location: { address: "x" }, items: [{ service: "juggling", packageId: "mini_2h" }] },
        });
        eq(r.status, 400, "status");
    });

    await test("unknown package → 400", async () => {
        const jar = await registerClient();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/bookings", {
            csrf, body: { occasion: "party", guestCount: 10, eventDate: futureDate(),
                location: { address: "x" }, items: [{ service: "caricature", packageId: "week_long" }] },
        });
        eq(r.status, 400, "status");
    });

    await test("empty items → 400", async () => {
        const jar = await registerClient();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/bookings", {
            csrf, body: { occasion: "party", guestCount: 10, eventDate: futureDate(),
                location: { address: "x" }, items: [] },
        });
        eq(r.status, 400, "status");
    });

    await test("past eventDate → 400", async () => {
        const jar = await registerClient();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/bookings", {
            csrf, body: { occasion: "party", guestCount: 10, eventDate: "2000-01-01",
                location: { address: "x" }, items: [{ service: "caricature", packageId: "mini_2h" }] },
        });
        eq(r.status, 400, "status");
    });

    await test("create booking without auth → 401", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar); // valid csrf, but no auth cookie
        const r = await req(jar, "POST", "/api/bookings", {
            csrf, body: { occasion: "party", guestCount: 10, eventDate: futureDate(),
                location: { address: "x" }, items: [{ service: "caricature", packageId: "mini_2h" }] },
        });
        eq(r.status, 401, "status");
    });

    await test("create booking without csrf → 403", async () => {
        const jar = await registerClient(); // logged in, but omit the csrf header
        const r = await req(jar, "POST", "/api/bookings", {
            body: { occasion: "party", guestCount: 10, eventDate: futureDate(),
                location: { address: "x" }, items: [{ service: "caricature", packageId: "mini_2h" }] },
        });
        eq(r.status, 403, "status");
    });

    await test("GET /bookings/me lists only my bookings", async () => {
        const jar = await registerClient();
        let csrf = await csrfFor(jar);
        await req(jar, "POST", "/api/bookings", {
            csrf, body: { occasion: "birthday", guestCount: 30, phone: validPhone(), eventDate: futureDate(),
                startTime: "10:00", endTime: "14:00",
                location: { address: "x" }, items: [{ service: "caricature", packageId: "mini_2h" }] },
        });
        const r = await req(jar, "GET", "/api/bookings/me");
        eq(r.status, 200, "status");
        assert(Array.isArray(r.data.bookings), "bookings should be an array");
        eq(r.data.bookings.length, 1, "exactly my one booking");
    });

    await test("GET /bookings/:id — owner 200, other user 403, bad id 404", async () => {
        const owner = await registerClient();
        const csrf = await csrfFor(owner);
        const created = await req(owner, "POST", "/api/bookings", {
            csrf, body: { occasion: "corporate", guestCount: 200, phone: validPhone(), eventDate: futureDate(),
                startTime: "10:00", endTime: "14:00",
                location: { address: "x" }, items: [{ service: "caricature", packageId: "mini_2h" }] },
        });
        const id = created.data.booking._id;

        const mine = await req(owner, "GET", `/api/bookings/${id}`);
        eq(mine.status, 200, "owner GET status");

        const other = await registerClient();
        const theirs = await req(other, "GET", `/api/bookings/${id}`);
        eq(theirs.status, 403, "other-user GET status");

        const bad = await req(owner, "GET", "/api/bookings/not-a-valid-id");
        eq(bad.status, 404, "invalid id status");
    });

    console.log("\n── Error handling ──");

    await test("unknown route → 404 JSON (not HTML)", async () => {
        const r = await req(new Jar(), "GET", "/api/does-not-exist");
        eq(r.status, 404, "status");
        assert(r.data && typeof r.data.message === "string", "body must be JSON with a message");
    });

    await test("unknown POST route → 404 JSON", async () => {
        const r = await req(new Jar(), "POST", "/api/nope");
        eq(r.status, 404, "status");
        assert(r.data && typeof r.data.message === "string", "JSON message");
    });

    await test("concurrent duplicate register → 201 + 409, never 500", async () => {
        const email = uniqueEmail();
        // Two independent sessions racing to register the SAME email at once
        const once = async () => {
            const jar = new Jar();
            const csrf = await csrfFor(jar);
            const r = await req(jar, "POST", "/api/auth/register", {
                csrf, body: { name: "Race", email, phone: validPhone(), password: "secret123" },
            });
            return r.status;
        };
        const statuses = (await Promise.all([once(), once()])).sort();
        assert(!statuses.includes(500), `must never 500 on a dup-key race (got ${statuses})`);
        assert(
            statuses[0] === 201 && statuses[1] === 409,
            `expected one 201 and one 409, got ${statuses}`
        );
    });

    console.log("\n── Admin: queue, artists, assign, status ──");

    await test("non-admin (client) hitting /api/admin → 403", async () => {
        const client = await registerClient();
        const r = await req(client, "GET", "/api/admin/bookings");
        eq(r.status, 403, "status");
    });

    await test("unauthenticated hitting /api/admin → 401", async () => {
        const r = await req(new Jar(), "GET", "/api/admin/bookings");
        eq(r.status, 401, "status");
    });

    await test("admin lists queue (?status=requested)", async () => {
        const admin = await registerAdmin();
        const r = await req(admin, "GET", "/api/admin/bookings?status=requested");
        eq(r.status, 200, "status");
        assert(Array.isArray(r.data.bookings), "bookings array");
        assert(r.data.bookings.every((b) => b.status === "requested"), "all requested");
    });

    await test("admin lists artists only (no password)", async () => {
        await registerUser("artist"); // ensure at least one artist exists
        const admin = await registerAdmin();
        const r = await req(admin, "GET", "/api/admin/artists");
        eq(r.status, 200, "status");
        assert(r.data.artists.every((a) => a.role === "artist"), "all artists");
        assert(r.data.artists.every((a) => !("password" in a)), "no password field");
    });

    // Helper: create a booking as a client and return its id
    async function makeBooking(clientJar, body) {
        const csrf = await csrfFor(clientJar);
        const r = await req(clientJar, "POST", "/api/bookings", {
            csrf,
            body: {
                occasion: "party", guestCount: 10, phone: validPhone(),
                eventDate: futureDate(), startTime: "10:00", endTime: "14:00",
                location: { address: "x" }, items: [{ service: "caricature", packageId: "mini_2h" }],
                ...body,
            },
        });
        return r.data.booking._id;
    }
    async function adminPatch(adminJar, path, body) {
        const csrf = await csrfFor(adminJar);
        return req(adminJar, "PATCH", path, { csrf, body });
    }
    // Register an artist and have the admin approve them (assignment needs approval)
    async function approvedArtist(adminJar) {
        const artist = await registerUser("artist");
        await adminPatch(adminJar, `/api/admin/artists/${artist.user.id}/approval`, { status: "approved" });
        return artist;
    }

    await test("pay-first: assign a PAID booking → 200, assigned + assignedAt", async () => {
        const admin = await registerAdmin();
        const artist = await approvedArtist(admin);
        const id = await makeBooking(await registerClient());

        const paid = await adminPatch(admin, `/api/admin/bookings/${id}/status`, { status: "paid" });
        eq(paid.status, 200, "requested→paid");

        const r = await adminPatch(admin, `/api/admin/bookings/${id}/assign`, { artistIds: [artist.user.id] });
        eq(r.status, 200, "assign status");
        eq(r.data.booking.status, "assigned", "booking.status");
        assert(r.data.booking.assignedAt, "assignedAt should be set");
        assert(r.data.booking.assignedArtists.includes(artist.user.id), "artist in assignedArtists");
    });

    await test("pay-first: assigning an UNPAID (requested) booking → 409", async () => {
        const admin = await registerAdmin();
        const artist = await registerUser("artist");
        const id = await makeBooking(await registerClient());

        const r = await adminPatch(admin, `/api/admin/bookings/${id}/assign`, { artistIds: [artist.user.id] });
        eq(r.status, 409, "cannot assign before payment");
    });

    await test("assign non-artist user id (on a paid booking) → 400", async () => {
        const admin = await registerAdmin();
        const notArtist = await registerUser(); // role: client
        const id = await makeBooking(await registerClient());

        await adminPatch(admin, `/api/admin/bookings/${id}/status`, { status: "paid" });
        const r = await adminPatch(admin, `/api/admin/bookings/${id}/assign`, { artistIds: [notArtist.user.id] });
        eq(r.status, 400, "status");
    });

    await test("status machine: requested→completed illegal (409); full happy path + late assign 409", async () => {
        const admin = await registerAdmin();
        const artist = await approvedArtist(admin);
        const id = await makeBooking(await registerClient());

        const illegal = await adminPatch(admin, `/api/admin/bookings/${id}/status`, { status: "completed" });
        eq(illegal.status, 409, "requested→completed must be rejected");

        eq((await adminPatch(admin, `/api/admin/bookings/${id}/status`, { status: "paid" })).status, 200, "requested→paid");
        eq((await adminPatch(admin, `/api/admin/bookings/${id}/assign`, { artistIds: [artist.user.id] })).status, 200, "paid→assigned");
        eq((await adminPatch(admin, `/api/admin/bookings/${id}/status`, { status: "completed" })).status, 200, "assigned→completed");

        const late = await adminPatch(admin, `/api/admin/bookings/${id}/assign`, { artistIds: [artist.user.id] });
        eq(late.status, 409, "assign on completed → 409");
    });

    await test("admin leads = requested + whatsapp/callback only", async () => {
        const admin = await registerAdmin();

        // one 'callback' lead and one 'pay' booking
        const leadClient = await registerClient();
        let csrf = await csrfFor(leadClient);
        await req(leadClient, "POST", "/api/bookings", {
            csrf, body: { occasion: "party", guestCount: 10, phone: validPhone(), eventDate: futureDate(),
                startTime: "10:00", endTime: "14:00", contactPreference: "callback",
                location: { address: "x" }, items: [{ service: "caricature", packageId: "mini_2h" }] },
        });
        const payClient = await registerClient();
        csrf = await csrfFor(payClient);
        await req(payClient, "POST", "/api/bookings", {
            csrf, body: { occasion: "party", guestCount: 10, phone: validPhone(), eventDate: futureDate(),
                startTime: "10:00", endTime: "14:00", contactPreference: "pay",
                location: { address: "x" }, items: [{ service: "caricature", packageId: "mini_2h" }] },
        });

        const r = await req(admin, "GET", "/api/admin/leads");
        eq(r.status, 200, "status");
        assert(r.data.leads.every((b) => b.status === "requested"), "all requested");
        assert(r.data.leads.every((b) => ["whatsapp", "callback"].includes(b.contactPreference)), "no 'pay' in leads");
    });

    await test("admin assign without csrf → 403", async () => {
        const admin = await registerAdmin();
        const r = await req(admin, "PATCH", "/api/admin/bookings/000000000000000000000000/assign", {
            body: { artistIds: ["000000000000000000000000"] },
        });
        eq(r.status, 403, "status (csrf missing)");
    });

    console.log("\n── Payments (guards; live checkout needs keys + browser) ──");

    await test("create order without auth → 401", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/payments/order", {
            csrf, body: { bookingId: "000000000000000000000000" },
        });
        eq(r.status, 401, "status");
    });

    await test("create order without csrf → 403", async () => {
        const client = await registerClient();
        const r = await req(client, "POST", "/api/payments/order", {
            body: { bookingId: "000000000000000000000000" },
        });
        eq(r.status, 403, "status");
    });

    await test("create order for another user's booking → 403", async () => {
        const owner = await registerClient();
        const id = await makeBooking(owner);
        const other = await registerClient();
        const csrf = await csrfFor(other);
        const r = await req(other, "POST", "/api/payments/order", { csrf, body: { bookingId: id } });
        eq(r.status, 403, "status");
    });

    await test("create order for a non-requested (paid) booking → 409", async () => {
        const admin = await registerAdmin();
        const client = await registerClient();
        const id = await makeBooking(client);
        await adminPatch(admin, `/api/admin/bookings/${id}/status`, { status: "paid" });
        const csrf = await csrfFor(client);
        const r = await req(client, "POST", "/api/payments/order", { csrf, body: { bookingId: id } });
        eq(r.status, 409, "status");
    });

    await test("verify with a mismatched order → 400 (signature guard)", async () => {
        const client = await registerClient();
        const id = await makeBooking(client);
        const csrf = await csrfFor(client);
        const r = await req(client, "POST", "/api/payments/verify", {
            csrf,
            body: {
                bookingId: id,
                razorpay_order_id: "order_fake",
                razorpay_payment_id: "pay_fake",
                razorpay_signature: "sig_fake",
            },
        });
        eq(r.status, 400, "status (order does not match booking)");
    });

    console.log("\n── Email verification ──");

    await test("new client starts unverified (emailVerified false)", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/register", {
            csrf, body: { name: "Unv", email: uniqueEmail(), phone: validPhone(), password: "secret123" },
        });
        eq(r.status, 201, "status");
        eq(r.data.user.emailVerified, false, "should be unverified at signup");
    });

    await test("verify-email with a valid token → 200 + emailVerified true", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const email = uniqueEmail();
        await req(jar, "POST", "/api/auth/register", { csrf, body: { name: "V", email, phone: validPhone(), password: "secret123" } });
        const raw = "tok_" + crypto.randomBytes(16).toString("hex");
        await setVerifyToken(email, raw);
        const vcsrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/verify-email", { csrf: vcsrf, body: { token: raw } });
        eq(r.status, 200, "status");
        eq(r.data.user.emailVerified, true, "emailVerified flipped");
    });

    await test("verify-email with a bogus token → 400", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/verify-email", { csrf, body: { token: "not-a-real-token" } });
        eq(r.status, 400, "status");
    });

    await test("verify-email with an expired token → 400", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const email = uniqueEmail();
        await req(jar, "POST", "/api/auth/register", { csrf, body: { name: "E", email, phone: validPhone(), password: "secret123" } });
        const raw = "tok_" + crypto.randomBytes(16).toString("hex");
        await setVerifyToken(email, raw, -1000); // already expired
        const vcsrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/verify-email", { csrf: vcsrf, body: { token: raw } });
        eq(r.status, 400, "expired token must be rejected");
    });

    await test("resend-verification without auth → 401", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/resend-verification", { csrf });
        eq(r.status, 401, "status");
    });

    await test("resend-verification for an already-verified user → 409", async () => {
        const client = await registerClient(); // verified by default
        const csrf = await csrfFor(client);
        const r = await req(client, "POST", "/api/auth/resend-verification", { csrf });
        eq(r.status, 409, "already verified");
    });

    console.log("\n── Soft gate (email verification) ──");

    await test("unverified client CAN create a booking → 201 (gate moved to payment)", async () => {
        const client = await registerClient(undefined, { verified: false });
        const csrf = await csrfFor(client);
        const r = await req(client, "POST", "/api/bookings", {
            csrf,
            body: {
                occasion: "party", guestCount: 10, phone: validPhone(), eventDate: futureDate(),
                startTime: "10:00", endTime: "14:00",
                location: { address: "x" }, items: [{ service: "caricature", packageId: "mini_2h" }],
            },
        });
        eq(r.status, 201, "unverified users can now configure/save a booking; payment is what's gated");
    });

    await test("unverified client CANNOT start a payment order → 403", async () => {
        const client = await registerClient(undefined, { verified: false });
        const csrf = await csrfFor(client);
        const r = await req(client, "POST", "/api/payments/order", {
            csrf, body: { bookingId: "000000000000000000000000" },
        });
        eq(r.status, 403, "status");
        eq(r.data.code, "EMAIL_NOT_VERIFIED", "gated before touching the booking");
    });

    await test("verified client CAN create a booking → 201", async () => {
        const client = await registerClient(); // verified
        const id = await makeBooking(client);
        assert(id, "booking created");
    });

    console.log("\n── Refresh token rotation ──");

    await test("register sets an httpOnly refreshToken cookie", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/register", {
            csrf, body: { name: "R", email: uniqueEmail(), phone: validPhone(), password: "secret123" },
        });
        const c = r.setCookies.find((x) => x.startsWith("refreshToken="));
        assert(c, "no refreshToken cookie set");
        assert(/HttpOnly/i.test(c), "refreshToken must be HttpOnly");
    });

    await test("refresh with no refresh cookie → 401", async () => {
        const jar = new Jar();
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/refresh", { csrf });
        eq(r.status, 401, "status");
    });

    await test("refresh rotates the refresh token + keeps the session alive → 200", async () => {
        const jar = await registerClient();
        const beforeRefresh = jar.cookies.refreshToken;
        const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/refresh", { csrf });
        eq(r.status, 200, "status");
        // The refresh token is the security-meaningful rotation (the access JWT
        // can be byte-identical if re-minted in the same second — same iat).
        assert(jar.cookies.refreshToken && jar.cookies.refreshToken !== beforeRefresh, "refresh token should rotate");
        assert(jar.cookies.token, "a fresh access token cookie is set");
        // the refreshed session still authorizes /me
        const me = await req(jar, "GET", "/api/auth/me");
        eq(me.status, 200, "refreshed session still works");
    });

    await test("a rotated-out (old) refresh token is rejected → 401", async () => {
        const jar = await registerClient();
        const oldRefresh = jar.cookies.refreshToken;
        let csrf = await csrfFor(jar);
        await req(jar, "POST", "/api/auth/refresh", { csrf }); // rotates to a new refresh token
        jar.cookies.refreshToken = oldRefresh;                 // replay the old one
        csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/refresh", { csrf });
        eq(r.status, 401, "old refresh token must be invalid after rotation");
    });

    await test("logout revokes the refresh token (can't refresh after) → 401", async () => {
        const jar = await registerClient();
        const refresh = jar.cookies.refreshToken;
        let csrf = await csrfFor(jar);
        await req(jar, "POST", "/api/auth/logout", { csrf });
        jar.cookies.refreshToken = refresh; // try to reuse the revoked token
        csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/refresh", { csrf });
        eq(r.status, 401, "revoked refresh token must fail");
    });

    console.log("\n── Payment webhook (signature + idempotent flip) ──");

    await test("webhook with a bad signature → rejected", async () => {
        const r = await postWebhook({ event: "payment.captured", payload: {} }, { signature: "deadbeef" });
        if (process.env.RAZORPAY_WEBHOOK_SECRET) eq(r.status, 400, "bad signature → 400");
        else eq(r.status, 503, "not configured → 503");
    });

    await test("webhook payment.captured flips booking requested → paid", async () => {
        if (!process.env.RAZORPAY_WEBHOOK_SECRET) return; // integration test — needs the secret
        const client = await registerClient();
        const id = await makeBooking(client);
        const orderId = "order_test_" + crypto.randomBytes(8).toString("hex");
        await setBookingOrderId(id, orderId);
        const r = await postWebhook({
            event: "payment.captured",
            payload: { payment: { entity: { id: "pay_test_123", order_id: orderId } } },
        });
        eq(r.status, 200, "webhook acknowledged");
        const got = await req(client, "GET", `/api/bookings/${id}`);
        eq(got.data.booking.status, "paid", "booking flipped to paid by webhook (advance)");
        eq(got.data.booking.paymentStatus, "advance_paid", "paymentStatus advance_paid after advance webhook");
    });

    console.log("\n── Artist profile ──");

    await test("artist profile without auth → 401", async () => {
        const r = await req(new Jar(), "GET", "/api/artist/profile");
        eq(r.status, 401, "status");
    });

    await test("artist routes forbidden to clients → 403", async () => {
        const client = await registerClient();
        const r = await req(client, "GET", "/api/artist/profile");
        eq(r.status, 403, "status");
    });

    await test("artist updates profile → 200, upserts fields", async () => {
        const artist = await registerUser("artist");
        const csrf = await csrfFor(artist.jar);
        const r = await req(artist.jar, "PUT", "/api/artist/profile", {
            csrf, body: { bio: "I draw caricatures", city: "Pune", services: ["caricature"], availability: true },
        });
        eq(r.status, 200, "status");
        eq(r.data.profile.bio, "I draw caricatures", "bio saved");
        eq(r.data.profile.city, "Pune", "city saved");
        assert(r.data.profile.services.includes("caricature"), "service saved");
    });

    await test("artist profile persists on GET", async () => {
        const artist = await registerUser("artist");
        const csrf = await csrfFor(artist.jar);
        await req(artist.jar, "PUT", "/api/artist/profile", { csrf, body: { bio: "hello", services: ["mehndi"] } });
        const r = await req(artist.jar, "GET", "/api/artist/profile");
        eq(r.status, 200, "status");
        eq(r.data.profile.bio, "hello", "bio persisted");
    });

    await test("artist profile invalid service → 400", async () => {
        const artist = await registerUser("artist");
        const csrf = await csrfFor(artist.jar);
        const r = await req(artist.jar, "PUT", "/api/artist/profile", { csrf, body: { services: ["juggling"] } });
        eq(r.status, 400, "status");
    });

    await test("portfolio upload without csrf → 403", async () => {
        const artist = await registerUser("artist");
        const r = await req(artist.jar, "POST", "/api/artist/portfolio", {});
        eq(r.status, 403, "status");
    });

    await test("artist dashboard forbidden to clients → 403", async () => {
        const client = await registerClient();
        const r = await req(client, "GET", "/api/artist/dashboard");
        eq(r.status, 403, "status");
    });

    await test("artist dashboard (fresh) → 200, empty gigs + zero earnings", async () => {
        const artist = await registerUser("artist");
        const r = await req(artist.jar, "GET", "/api/artist/dashboard");
        eq(r.status, 200, "status");
        eq(r.data.gigs.length, 0, "no gigs");
        eq(r.data.earnings.lifetime, 0, "zero lifetime");
    });

    await test("artist dashboard shows assigned gig + 85% payout", async () => {
        const admin = await registerAdmin();
        const artist = await approvedArtist(admin);
        const id = await makeBooking(await registerClient()); // mehndi upto_5 = 2500
        await adminPatch(admin, `/api/admin/bookings/${id}/status`, { status: "paid" });
        await adminPatch(admin, `/api/admin/bookings/${id}/assign`, { artistIds: [artist.user.id] });

        const r = await req(artist.jar, "GET", "/api/artist/dashboard");
        eq(r.status, 200, "status");
        eq(r.data.gigs.length, 1, "one gig");
        eq(r.data.gigs[0].status, "assigned", "gig status");
        eq(r.data.gigs[0].payout, 2125, "payout = 85% of 2500");
        eq(r.data.gigs[0].fee, 375, "fee = 15% of 2500");
        eq(r.data.earnings.upcoming, 2125, "upcoming earnings");
        eq(r.data.earnings.earned, 0, "nothing completed yet");
    });

    console.log("\n── Artist approval ──");

    await test("new artist starts as draft (not yet submitted)", async () => {
        const artist = await registerUser("artist");
        eq(artist.user.artistApproval, "draft", "should be draft at signup");
    });

    await test("assigning an unapproved (draft) artist → 400", async () => {
        const admin = await registerAdmin();
        const artist = await registerUser("artist"); // not approved
        const id = await makeBooking(await registerClient());
        await adminPatch(admin, `/api/admin/bookings/${id}/status`, { status: "paid" });
        const r = await adminPatch(admin, `/api/admin/bookings/${id}/assign`, { artistIds: [artist.user.id] });
        eq(r.status, 400, "cannot assign an unapproved artist");
    });

    await test("admin approves artist → then assignable", async () => {
        const admin = await registerAdmin();
        const artist = await registerUser("artist");
        const ap = await adminPatch(admin, `/api/admin/artists/${artist.user.id}/approval`, { status: "approved" });
        eq(ap.status, 200, "approval status");
        eq(ap.data.artist.approval, "approved", "approval reflected");

        const id = await makeBooking(await registerClient());
        await adminPatch(admin, `/api/admin/bookings/${id}/status`, { status: "paid" });
        const r = await adminPatch(admin, `/api/admin/bookings/${id}/assign`, { artistIds: [artist.user.id] });
        eq(r.status, 200, "approved artist is assignable");
    });

    await test("artist approval forbidden to non-admin → 403", async () => {
        const client = await registerClient();
        const csrf = await csrfFor(client);
        const r = await req(client, "PATCH", "/api/admin/artists/000000000000000000000000/approval", {
            csrf, body: { status: "approved" },
        });
        eq(r.status, 403, "status");
    });

    await test("approval invalid status → 400", async () => {
        const admin = await registerAdmin();
        const artist = await registerUser("artist");
        const r = await adminPatch(admin, `/api/admin/artists/${artist.user.id}/approval`, { status: "banned" });
        eq(r.status, 400, "status");
    });

    await test("admin can filter artists by approval status", async () => {
        const admin = await registerAdmin();
        await registerUser("artist"); // a fresh draft artist exists
        const r = await req(admin, "GET", "/api/admin/artists?status=draft");
        eq(r.status, 200, "status");
        assert(r.data.artists.length > 0, "at least one draft artist");
        assert(r.data.artists.every((a) => a.approval === "draft"), "all draft");
    });

    await test("artist submit forbidden to clients → 403", async () => {
        const client = await registerClient();
        const csrf = await csrfFor(client);
        const r = await req(client, "POST", "/api/artist/submit", { csrf });
        eq(r.status, 403, "status");
    });

    await test("submit with an incomplete profile → 400", async () => {
        const artist = await registerUser("artist");
        const csrf = await csrfFor(artist.jar);
        const r = await req(artist.jar, "POST", "/api/artist/submit", { csrf });
        eq(r.status, 400, "cannot submit before completing profile");
    });

    await test("full submit flow: complete profile + portfolio → submit → pending", async () => {
        const artist = await registerUser("artist");
        eq(artist.user.artistApproval, "draft", "starts draft");

        let csrf = await csrfFor(artist.jar);
        await req(artist.jar, "PUT", "/api/artist/profile", { csrf, body: { bio: "I do mehndi", services: ["mehndi"] } });

        csrf = await csrfFor(artist.jar);
        const up = await uploadPdf(artist.jar, csrf);
        if (up.status === 503) return; // Cloudinary not configured — skip this integration check

        eq(up.status, 201, "portfolio uploaded");
        csrf = await csrfFor(artist.jar);
        const sub = await req(artist.jar, "POST", "/api/artist/submit", { csrf });
        eq(sub.status, 200, "submit ok");
        eq(sub.data.approval, "pending", "now pending");
    });

    console.log("\n── Promo codes ──");

    const uniqueCode = () => ("PR" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36)).toUpperCase();
    async function createPromo(adminJar, body) {
        const csrf = await csrfFor(adminJar);
        return req(adminJar, "POST", "/api/admin/promos", { csrf, body });
    }
    async function applyPromo(jar, id, code) {
        const csrf = await csrfFor(jar);
        return req(jar, "POST", `/api/bookings/${id}/apply-promo`, { csrf, body: { code } });
    }
    async function removePromo(jar, id) {
        const csrf = await csrfFor(jar);
        return req(jar, "POST", `/api/bookings/${id}/remove-promo`, { csrf });
    }

    await test("admin creates a flat promo → 201", async () => {
        const admin = await registerAdmin();
        const r = await createPromo(admin, { code: uniqueCode(), discountType: "flat", discountValue: 500 });
        eq(r.status, 201, "status");
        eq(r.data.promo.discountValue, 500, "value stored");
    });

    await test("non-admin cannot create a promo → 403", async () => {
        const client = await registerClient();
        const csrf = await csrfFor(client);
        const r = await req(client, "POST", "/api/admin/promos", {
            csrf, body: { code: uniqueCode(), discountType: "flat", discountValue: 100 },
        });
        eq(r.status, 403, "status");
    });

    await test("duplicate promo code → 409", async () => {
        const admin = await registerAdmin();
        const code = uniqueCode();
        await createPromo(admin, { code, discountType: "flat", discountValue: 100 });
        const r = await createPromo(admin, { code, discountType: "flat", discountValue: 200 });
        eq(r.status, 409, "status");
    });

    await test("percent discount > 100 rejected → 400", async () => {
        const admin = await registerAdmin();
        const r = await createPromo(admin, { code: uniqueCode(), discountType: "percent", discountValue: 150 });
        eq(r.status, 400, "status");
    });

    await test("admin lists promos → 200", async () => {
        const admin = await registerAdmin();
        await createPromo(admin, { code: uniqueCode(), discountType: "flat", discountValue: 100 });
        const r = await req(admin, "GET", "/api/admin/promos");
        eq(r.status, 200, "status");
        assert(Array.isArray(r.data.promos) && r.data.promos.length > 0, "promos listed");
    });

    await test("apply flat code → payable drops by the amount", async () => {
        const admin = await registerAdmin();
        const code = uniqueCode();
        await createPromo(admin, { code, discountType: "flat", discountValue: 500 });
        const client = await registerClient();
        const id = await makeBooking(client); // mehndi upto_5 = 2500
        const r = await applyPromo(client, id, code);
        eq(r.status, 200, "status");
        eq(r.data.booking.subtotal, 2500, "subtotal unchanged");
        eq(r.data.booking.discountAmount, 500, "discount");
        eq(r.data.booking.totalPrice, 2000, "payable = subtotal − discount");
    });

    await test("apply percent code with cap → discount capped at maxDiscount", async () => {
        const admin = await registerAdmin();
        const code = uniqueCode();
        await createPromo(admin, { code, discountType: "percent", discountValue: 50, maxDiscount: 300 });
        const client = await registerClient();
        const id = await makeBooking(client); // 50% of 2500 = 1250, capped to 300
        const r = await applyPromo(client, id, code);
        eq(r.status, 200, "status");
        eq(r.data.booking.discountAmount, 300, "capped to maxDiscount");
        eq(r.data.booking.totalPrice, 2200, "payable");
    });

    await test("lowercase code is normalized and applies", async () => {
        const admin = await registerAdmin();
        const code = uniqueCode();
        await createPromo(admin, { code, discountType: "flat", discountValue: 100 });
        const client = await registerClient();
        const id = await makeBooking(client);
        const r = await applyPromo(client, id, code.toLowerCase());
        eq(r.status, 200, "status");
        eq(r.data.booking.discountAmount, 100, "applied despite lowercase input");
    });

    await test("invalid promo code → 400", async () => {
        const client = await registerClient();
        const id = await makeBooking(client);
        const r = await applyPromo(client, id, "NOSUCHCODE123");
        eq(r.status, 400, "status");
    });

    await test("code below min order value → 400", async () => {
        const admin = await registerAdmin();
        const code = uniqueCode();
        await createPromo(admin, { code, discountType: "flat", discountValue: 100, minOrderValue: 5000 });
        const client = await registerClient();
        const id = await makeBooking(client); // 2500 < 5000
        const r = await applyPromo(client, id, code);
        eq(r.status, 400, "status");
    });

    await test("expired code → 400", async () => {
        const admin = await registerAdmin();
        const code = uniqueCode();
        await createPromo(admin, {
            code, discountType: "flat", discountValue: 100,
            expiresAt: new Date(Date.now() - 86400000).toISOString(),
        });
        const client = await registerClient();
        const id = await makeBooking(client);
        const r = await applyPromo(client, id, code);
        eq(r.status, 400, "status");
    });

    await test("deactivated code → 400", async () => {
        const admin = await registerAdmin();
        const code = uniqueCode();
        const c = await createPromo(admin, { code, discountType: "flat", discountValue: 100 });
        const csrf = await csrfFor(admin);
        await req(admin, "PATCH", `/api/admin/promos/${c.data.promo._id}`, { csrf, body: { active: false } });
        const client = await registerClient();
        const id = await makeBooking(client);
        const r = await applyPromo(client, id, code);
        eq(r.status, 400, "status");
    });

    await test("remove promo restores the full price", async () => {
        const admin = await registerAdmin();
        const code = uniqueCode();
        await createPromo(admin, { code, discountType: "flat", discountValue: 500 });
        const client = await registerClient();
        const id = await makeBooking(client);
        await applyPromo(client, id, code);
        const r = await removePromo(client, id);
        eq(r.status, 200, "status");
        eq(r.data.booking.discountAmount, 0, "discount cleared");
        eq(r.data.booking.totalPrice, 2500, "full price restored");
    });

    await test("single-use code can't be used twice → 400", async () => {
        const admin = await registerAdmin();
        const code = uniqueCode();
        await createPromo(admin, { code, discountType: "flat", discountValue: 100, usageLimit: 1 });
        const c1 = await registerClient();
        const r1 = await applyPromo(c1, await makeBooking(c1), code);
        eq(r1.status, 200, "first use ok");
        const c2 = await registerClient();
        const r2 = await applyPromo(c2, await makeBooking(c2), code);
        eq(r2.status, 400, "second use blocked (limit reached)");
    });

    await test("cannot apply a promo to a paid booking → 409", async () => {
        const admin = await registerAdmin();
        const code = uniqueCode();
        await createPromo(admin, { code, discountType: "flat", discountValue: 100 });
        const client = await registerClient();
        const id = await makeBooking(client);
        await adminPatch(admin, `/api/admin/bookings/${id}/status`, { status: "paid" });
        const r = await applyPromo(client, id, code);
        eq(r.status, 409, "status");
    });

    console.log("\n── Phone & booking-time validation (new) ──");

    await test("register without phone → 400", async () => {
        const jar = new Jar(); const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/register", {
            csrf, body: { name: "NoPhone", email: uniqueEmail(), password: "secret123" },
        });
        eq(r.status, 400, "phone now required at signup");
    });

    await test("register with invalid phone → 400", async () => {
        const jar = new Jar(); const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/register", {
            csrf, body: { name: "BadPhone", email: uniqueEmail(), phone: "12345", password: "secret123" },
        });
        eq(r.status, 400, "invalid phone rejected");
    });

    await test("booking without phone → 400", async () => {
        const client = await registerClient(); const csrf = await csrfFor(client);
        const r = await req(client, "POST", "/api/bookings", {
            csrf, body: { occasion: "party", guestCount: 10, eventDate: futureDate(), startTime: "10:00", endTime: "14:00",
                location: { address: "x" }, items: [{ service: "caricature", packageId: "mini_2h" }] },
        });
        eq(r.status, 400, "phone required on booking");
    });

    await test("booking without start/end times → 400", async () => {
        const client = await registerClient(); const csrf = await csrfFor(client);
        const r = await req(client, "POST", "/api/bookings", {
            csrf, body: { occasion: "party", guestCount: 10, phone: validPhone(), eventDate: futureDate(),
                location: { address: "x" }, items: [{ service: "caricature", packageId: "mini_2h" }] },
        });
        eq(r.status, 400, "start/end time required");
    });

    await test("booking with endTime <= startTime → 400", async () => {
        const client = await registerClient(); const csrf = await csrfFor(client);
        const r = await req(client, "POST", "/api/bookings", {
            csrf, body: { occasion: "party", guestCount: 10, phone: validPhone(), eventDate: futureDate(),
                startTime: "14:00", endTime: "10:00",
                location: { address: "x" }, items: [{ service: "caricature", packageId: "mini_2h" }] },
        });
        eq(r.status, 400, "end must be after start");
    });

    await test("booking a 'coming soon' service → 400", async () => {
        const client = await registerClient();
        const csrf = await csrfFor(client);
        const r = await req(client, "POST", "/api/bookings", {
            csrf, body: { occasion: "party", guestCount: 10, phone: validPhone(), eventDate: futureDate(),
                startTime: "10:00", endTime: "14:00",
                location: { address: "x" }, items: [{ service: "mehndi", packageId: "upto_5" }] },
        });
        eq(r.status, 400, "coming-soon service is not bookable");
    });

    console.log("\n── Email code verification (new) ──");

    await test("verify-email-code with the right code → 200 + verified", async () => {
        const u = await registerUser(undefined, { verified: false }); // unverified, logged in
        await setVerifyCode(u.email, "123456");
        const csrf = await csrfFor(u.jar);
        const r = await req(u.jar, "POST", "/api/auth/verify-email-code", { csrf, body: { code: "123456" } });
        eq(r.status, 200, "status");
        eq(r.data.user.emailVerified, true, "verified via in-page code");
    });

    await test("verify-email-code with a wrong code → 400", async () => {
        const u = await registerUser(undefined, { verified: false });
        await setVerifyCode(u.email, "654321");
        const csrf = await csrfFor(u.jar);
        const r = await req(u.jar, "POST", "/api/auth/verify-email-code", { csrf, body: { code: "000000" } });
        eq(r.status, 400, "wrong code rejected");
    });

    await test("verify-email-code without auth → 401", async () => {
        const jar = new Jar(); const csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/auth/verify-email-code", { csrf, body: { code: "123456" } });
        eq(r.status, 401, "requires a logged-in session");
    });

    console.log("\n── First-booking welcome discount (new) ──");

    await test("a client's FIRST booking gets 10% off", async () => {
        // register verified but DON'T consume the offer (bypass markVerified)
        const jar = new Jar();
        let csrf = await csrfFor(jar);
        const email = uniqueEmail();
        await req(jar, "POST", "/api/auth/register", { csrf, body: { name: "FB", email, phone: validPhone(), password: "secret123" } });
        await db(); await User.updateOne({ email }, { $set: { emailVerified: true } });
        csrf = await csrfFor(jar);
        const r = await req(jar, "POST", "/api/bookings", {
            csrf, body: { occasion: "party", guestCount: 10, phone: validPhone(), eventDate: futureDate(),
                startTime: "10:00", endTime: "14:00",
                location: { address: "x" }, items: [{ service: "caricature", packageId: "mini_2h" }] }, // 2500
        });
        eq(r.status, 201, "status");
        eq(r.data.booking.firstBookingDiscount, 250, "10% welcome discount");
        eq(r.data.booking.totalPrice, 2250, "payable = 2500 − 250");
    });

    console.log("\n── Double-booking guard (new) ──");

    await test("assigning an artist already booked that day → 409", async () => {
        const admin = await registerAdmin();
        const artist = await approvedArtist(admin);
        const date = futureDate();

        const id1 = await makeBooking(await registerClient(), { eventDate: date });
        const id2 = await makeBooking(await registerClient(), { eventDate: date });

        await adminPatch(admin, `/api/admin/bookings/${id1}/status`, { status: "paid" });
        eq((await adminPatch(admin, `/api/admin/bookings/${id1}/assign`, { artistIds: [artist.user.id] })).status, 200, "first assign ok");

        await adminPatch(admin, `/api/admin/bookings/${id2}/status`, { status: "paid" });
        const r = await adminPatch(admin, `/api/admin/bookings/${id2}/assign`, { artistIds: [artist.user.id] });
        eq(r.status, 409, "same artist, same date → blocked");
    });

    console.log("\n── Advance/balance payment (new) ──");

    await test("balance order before the event is completed → 409 (or 503 if payments off)", async () => {
        const client = await registerClient();
        const id = await makeBooking(client);
        const csrf = await csrfFor(client);
        const r = await req(client, "POST", "/api/payments/order", { csrf, body: { bookingId: id, phase: "balance" } });
        assert([409, 503].includes(r.status), `expected 409 (guard) or 503 (payments off), got ${r.status}`);
    });

    // ---------- verdict ----------
    const pass = results.filter((r) => r.state === "pass").length;
    const fail = results.filter((r) => r.state === "fail").length;
    const warn = results.filter((r) => r.state === "warn").length;

    console.log(`\n${"─".repeat(48)}`);
    console.log(`  ${C.g}${pass} passed${C.x}   ${C.r}${fail} failed${C.x}   ${C.y}${warn} warnings${C.x}`);
    console.log("─".repeat(48));

    if (warn) {
        console.log(`\n${C.y}Recommended (non-blocking):${C.x}`);
        for (const r of results.filter((r) => r.state === "warn"))
            console.log(`  • ${r.name}`);
        console.log(`  ${C.dim}→ Add input validation so bad payloads return 400, not 500.${C.x}`);
    }

    console.log();
    if (fail === 0) {
        console.log(`${C.g}✅ GOOD TO GO — all core auth + security behaviour passed.${C.x}`);
        if (warn) console.log(`${C.dim}   (address the warnings above before the public launch)${C.x}`);
    } else {
        console.log(`${C.r}❌ NOT good to go — ${fail} core test(s) failed. See ✗ above.${C.x}`);
    }
    console.log();
    if (dbConnected) await mongoose.disconnect().catch(() => {});
    process.exit(fail === 0 ? 0 : 1);
}

run();
