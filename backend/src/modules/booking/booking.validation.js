import { z } from "zod";
import { OCCASIONS } from "../../config/catalog.js";

// One selected service. The client sends ONLY what they chose — no prices.
// zod's object parse strips any extra keys (e.g. a spoofed unitPrice/lineTotal).
const itemSchema = z.object({
    service: z.string().trim().min(1, "Service is required"),
    packageId: z.string().trim().min(1, "Package is required"),
    quantity: z.number().int().min(1).max(50).optional(), // artist/package count
});

export const createBookingSchema = z.object({
    occasion: z.enum(OCCASIONS),
    guestCount: z.number().int().min(1).max(100000),
    eventDate: z.coerce
        .date()
        .refine((d) => d.getTime() > Date.now(), "Event date must be in the future"),
    location: z.object({
        address: z.string().trim().min(1, "Address is required"),
        city: z.string().trim().optional(),
    }),
    contactPreference: z.enum(["pay", "whatsapp", "callback"]).optional(),
    notes: z.string().trim().max(1000).optional(),
    items: z.array(itemSchema).min(1, "At least one service is required"),
});
