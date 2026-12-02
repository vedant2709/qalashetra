import { z } from "zod";

// artistIds are ObjectId strings; existence + role:artist is checked in the service
export const assignSchema = z.object({
    artistIds: z
        .array(z.string().trim().min(1))
        .min(1, "At least one artist is required")
        .max(10),
});

export const statusSchema = z.object({
    status: z.enum(["assigned", "paid", "completed", "cancelled"]),
});

// For GET /bookings query params (validated in the controller — Express 5
// makes req.query read-only, so we can't swap it inside validate()).
export const listQuerySchema = z.object({
    status: z.enum(["requested", "assigned", "paid", "in_progress", "completed", "cancelled"]).optional(),
    contactPreference: z.enum(["pay", "whatsapp", "callback"]).optional(),
});

export const artistQuerySchema = z.object({
    status: z.enum(["draft", "pending", "approved", "rejected"]).optional(),
});

export const approvalSchema = z.object({
    status: z.enum(["approved", "rejected"]),
});
