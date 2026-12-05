import { z } from "zod";

// Normalize only strings; a non-string (e.g. an injected {$gt:""}) passes
// through unchanged and then fails z.email() → 400 (injection blocked).
const email = z.preprocess(
    (v) => (typeof v === "string" ? v.trim().toLowerCase() : v),
    z.email("A valid email is required")
);

// Indian mobile — accepts "9876543210", "+919876543210", "91 98765 43210".
const phone = z.preprocess(
    (v) => (typeof v === "string" ? v.replace(/[\s-]/g, "") : v),
    z.string().regex(/^(\+?91)?[6-9]\d{9}$/, "Enter a valid 10-digit mobile number")
);

export const registerSchema = z.object({
    name: z.string().trim().min(1, "Name is required"),
    email,
    password: z.string().min(6, "Password must be at least 6 characters"),
    phone, // required — we need a reachable number for bookings/notifications
    // role is constrained here too — "admin" can't even pass validation
    role: z.enum(["client", "artist"]).optional(),
});

export const loginSchema = z.object({
    email,
    password: z.string().min(1, "Password is required"),
});

export const verifyEmailSchema = z.object({
    token: z.string().min(1, "Verification token is required"),
});

export const verifyEmailCodeSchema = z.object({
    code: z.preprocess(
        (v) => (typeof v === "string" ? v.trim() : v),
        z.string().regex(/^\d{6}$/, "Enter the 6-digit code from your email")
    ),
});
