import mongoose from "mongoose";

/**
 * A discount code the admin hands to a client (e.g. after a bargain) or runs as
 * a campaign. The discount is ALWAYS computed server-side from these fields —
 * the client only ever sends the code string, never a price.
 *
 *   percent: discountValue is 1–100; optional maxDiscount caps the ₹ off.
 *   flat:    discountValue is a ₹ amount off.
 */
const promoCodeSchema = new mongoose.Schema(
    {
        // Stored uppercase + trimmed so "diwali500" and "DIWALI500 " match.
        code: {
            type: String,
            required: [true, "Code is required"],
            unique: true,
            uppercase: true,
            trim: true,
            minlength: [3, "Code must be at least 3 characters"],
            maxlength: [32, "Code is too long"],
        },
        discountType: {
            type: String,
            enum: ["percent", "flat"],
            required: true,
        },
        discountValue: { type: Number, required: true, min: 1 },

        // Only meaningful for percent codes: the most ₹ this code can ever take off.
        maxDiscount: { type: Number, min: 0 },

        // The booking subtotal must be at least this to use the code.
        minOrderValue: { type: Number, min: 0, default: 0 },

        // How many times the code may be used in total. null/undefined = unlimited.
        usageLimit: { type: Number, min: 1 },
        usedCount: { type: Number, default: 0, min: 0 },

        expiresAt: { type: Date }, // optional; absent = never expires
        active: { type: Boolean, default: true },

        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    },
    { timestamps: true }
);

const PromoCode = mongoose.model("PromoCode", promoCodeSchema);

export default PromoCode;
