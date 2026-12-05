import { z } from "zod";

export const orderSchema = z.object({
    bookingId: z.string().trim().min(1, "bookingId is required"),
    phase: z.enum(["advance", "balance"]).optional(),
});

export const verifySchema = z.object({
    bookingId: z.string().trim().min(1),
    razorpay_order_id: z.string().trim().min(1),
    razorpay_payment_id: z.string().trim().min(1),
    razorpay_signature: z.string().trim().min(1),
    phase: z.enum(["advance", "balance"]).optional(),
});
