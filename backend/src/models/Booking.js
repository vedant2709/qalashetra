import mongoose from "mongoose";

/**
 * One line item inside a booking — a single chosen service + its package.
 *
 * IMPORTANT: the money fields (unitPrice, lineTotal) are NEVER sent by the
 * client. The booking service looks them up in the server-side catalog and
 * fills them in before saving — same principle as "never trust the role".
 * The client only sends which service + which packageId they tapped.
 */
const bookingItemSchema = new mongoose.Schema(
    {
        service: {
            type: String,
            enum: ["caricature", "livepainting", "mehndi", "nailart", "bridalmehndi"],
            required: true,
        },
        pricingType: {
            type: String,
            enum: ["duration", "people", "fixed"], // Type A / Type B / Type C
            required: true,
        },
        packageId: { type: String, required: true },     // which card, e.g. "half_4h"
        packageLabel: { type: String, required: true },  // human label, e.g. "Half Day · 4 hrs"
        unitPrice: { type: Number, required: true, min: 0 },
        quantity: { type: Number, required: true, min: 1, default: 1 }, // artist/package count
        lineTotal: { type: Number, required: true, min: 0 },            // unitPrice * quantity
    },
    { _id: false } // line items don't need their own ObjectId
);

const bookingSchema = new mongoose.Schema(
    {
        // Who is booking — set from req.user (the logged-in client), not the body
        client: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true, // clients query "my bookings" by this
        },

        occasion: {
            type: String,
            enum: ["wedding", "birthday", "corporate", "party"],
            required: true,
        },
        guestCount: { type: Number, required: true, min: 1 },
        eventDate: { type: Date, required: true },

        location: {
            address: { type: String, trim: true, required: true },
            city: { type: String, trim: true },
        },

        // The chosen services. Must have at least one.
        items: {
            type: [bookingItemSchema],
            validate: [(v) => v.length > 0, "At least one service is required"],
        },

        // Server-computed, so the client can't guess the staffing or tamper the price
        recommendedArtists: { type: Number, min: 0 },                 // guests ÷ ratio
        subtotal: { type: Number, required: true, min: 0 },           // sum of lineTotals (pre-discount)
        firstBookingDiscount: { type: Number, default: 0, min: 0 },   // ₹ off, from the one-time welcome offer
        discountAmount: { type: Number, default: 0, min: 0 },         // ₹ off, from an applied promo code
        promoCode: { type: String, trim: true, uppercase: true },     // the applied code, if any
        totalPrice: { type: Number, required: true, min: 0 },         // PAYABLE = subtotal − firstBookingDiscount − discountAmount

        // Lifecycle: created as "requested" even before payment (lead capture)
        status: {
            type: String,
            enum: ["requested", "assigned", "paid", "completed", "cancelled"],
            default: "requested",
            index: true, // admin queue filters by this
        },

        // The ⭐ quote-screen choice — drives the admin Leads list
        contactPreference: {
            type: String,
            enum: ["pay", "whatsapp", "callback"],
            default: "pay",
        },

        // Razorpay payment details (orderId set at checkout, rest on success)
        payment: {
            orderId: { type: String },
            paymentId: { type: String },
            paidAt: { type: Date },
        },

        // Filled by admin on the Assign screen (artists are Users with role "artist")
        assignedArtists: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
        assignedAt: { type: Date }, // set when an artist is assigned

        // Free-text for custom requests / the "Custom Quote" escape hatch
        notes: { type: String, trim: true, maxlength: 1000 },
    },
    { timestamps: true }
);

const Booking = mongoose.model("Booking", bookingSchema);

export default Booking;
