import express from "express";
import rateLimit from "express-rate-limit";
import { register, login, logout } from "./auth.controller.js";
import protect from "../../middleware/protect.js";
import { validate } from "../../middleware/validate.js";
import { registerSchema, loginSchema } from "./auth.validation.js";

const router = express.Router();

// Brute-force limiter on the sensitive endpoints only (not /me, /logout).
// Strict in production; relaxed in dev so testing doesn't lock you out.
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: process.env.NODE_ENV === "production" ? 20 : 1000,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many attempts — please try again in a few minutes." },
});

router.post("/register", authLimiter, validate(registerSchema), register);
router.post("/login", authLimiter, validate(loginSchema), login);
router.post("/logout", logout);

// Example protected route — proves the cookie + protect middleware work
router.get("/me", protect, (req, res) => res.json({ user: req.user }));

export default router;