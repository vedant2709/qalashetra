import { z } from "zod";
import { OCCASIONS } from "../../config/catalog.js";

// One selected service. The client sends ONLY what they chose — no prices.
// zod's object parse strips any extra keys (e.g. a spoofed unitPrice/lineTotal).
const itemSchema = z.object({
    service: z.string().trim().min(1, "Service is required"),
    packageId: z.string().trim().min(1, "Package is required"),
    quantity: z.number().int().min(1).max(50).optional(), // artist/package count
});

// 24-hour clock time, e.g. "09:30", "14:00".
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

// Indian mobile — accepts "9876543210", "+919876543210", "91 98765 43210".
const phone = z.preprocess(
    (v) => (typeof v === "string" ? v.replace(/[\s-]/g, "") : v),
    z.string().regex(/^(\+?91)?[6-9]\d{9}$/, "Enter a valid 10-digit mobile number")
);

export const createBookingSchema = z
    .object({
        occasion: z.enum(OCCASIONS),
        guestCount: z.number().int().min(1).max(100000),
        phone,
        eventDate: z.coerce
            .date()
            // Allow same-day bookings: accept today (date resolves to 00:00 UTC) or
            // later, so an event booked for today isn't rejected as "in the past".
            .refine((d) => {
                const startOfToday = new Date();
                startOfToday.setUTCHours(0, 0, 0, 0);
                return d.getTime() >= startOfToday.getTime();
            }, "Event date can't be in the past"),
        startTime: z.string().regex(HHMM, "Start time must be in HH:mm (24h) format"),
        endTime: z.string().regex(HHMM, "End time must be in HH:mm (24h) format"),
        location: z.object({
            address: z.string().trim().min(1, "Address is required"),
            city: z.string().trim().optional(),
        }),
        contactPreference: z.enum(["pay", "whatsapp", "callback"]).optional(),
        notes: z.string().trim().max(1000).optional(),
        items: z.array(itemSchema).min(1, "At least one service is required"),
    })
    // Zero-padded HH:mm compares correctly as plain strings. (Overnight events
    // that cross midnight aren't supported yet.)
    .refine((d) => d.endTime > d.startTime, {
        message: "End time must be after start time",
        path: ["endTime"],
    });
