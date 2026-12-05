import express from "express";
import rateLimit from "express-rate-limit";
import {
    register, login, logout, refresh, verifyEmail, verifyEmailCode, resendVerification,
} from "./auth.controller.js";
import protect from "../../middleware/protect.js";
import { validate } from "../../middleware/validate.js";
import { registerSchema, loginSchema, verifyEmailSchema, verifyEmailCodeSchema } from "./auth.validation.js";

const router = express.Router();

// Brute-force limiter on the sensitive endpoints only (not /me, /logout, /refresh).
// Strict in production; relaxed in dev so testing doesn't lock you out.
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: process.env.NODE_ENV === "production" ? 20 : 1000,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many attempts — please try again in a few minutes." },
});

// Tighter limiter for the email resend so it can't be used to spam an inbox.
const resendLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: process.env.NODE_ENV === "production" ? 5 : 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many verification emails — please wait a few minutes." },
});

router.post("/register", authLimiter, validate(registerSchema), register);
router.post("/login", authLimiter, validate(loginSchema), login);
router.post("/logout", logout);

// Silently re-mint an expired access token from the refresh cookie (no limiter —
// the frontend calls this on normal 401s during a session).
router.post("/refresh", refresh);

// Email verification: public link-landing (token in body), in-page 6-digit code
// (logged-in), and logged-in resend. The code route is rate-limited to blunt
// online guessing on top of the per-user attempt lock.
router.post("/verify-email", validate(verifyEmailSchema), verifyEmail);
router.post("/verify-email-code", protect, authLimiter, validate(verifyEmailCodeSchema), verifyEmailCode);
router.post("/resend-verification", protect, resendLimiter, resendVerification);

// Example protected route — proves the cookie + protect middleware work
router.get("/me", protect, (req, res) => res.json({ user: req.user }));

export default router;
