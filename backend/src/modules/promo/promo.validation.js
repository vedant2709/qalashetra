import { z } from "zod";

// Admin: create a code. Percent codes are extra-guarded to ≤ 100.
export const createPromoSchema = z
    .object({
        code: z.string().trim().min(3, "Code must be at least 3 characters").max(32),
        discountType: z.enum(["percent", "flat"]),
        discountValue: z.number().positive("Discount must be greater than 0"),
        maxDiscount: z.number().min(0).optional(),
        minOrderValue: z.number().min(0).optional(),
        usageLimit: z.number().int().positive().optional(),
        expiresAt: z.coerce.date().optional(),
        active: z.boolean().optional(),
    })
    .refine((d) => d.discountType !== "percent" || d.discountValue <= 100, {
        message: "A percentage discount cannot exceed 100",
        path: ["discountValue"],
    });

// Admin: partial edit / toggle active.
export const updatePromoSchema = z.object({
    active: z.boolean().optional(),
    discountValue: z.number().positive().optional(),
    maxDiscount: z.number().min(0).optional(),
    minOrderValue: z.number().min(0).optional(),
    usageLimit: z.number().int().positive().optional(),
    expiresAt: z.coerce.date().optional(),
});

// Client: apply a code to their booking.
export const applyPromoSchema = z.object({
    code: z.string().trim().min(1, "Enter a promo code"),
});
