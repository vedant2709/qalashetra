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

        // Event window, captured from the client as 24h "HH:mm" strings. Optional
        // in the schema (not `required`) so bookings created before this field
        // existed still re-save cleanly on promo/payment updates; NEW bookings
        // must supply both — enforced in the create validation.
        startTime: { type: String, trim: true, match: [/^([01]\d|2[0-3]):[0-5]\d$/, "Invalid start time"] },
        endTime: { type: String, trim: true, match: [/^([01]\d|2[0-3]):[0-5]\d$/, "Invalid end time"] },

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

        // Lifecycle: created as "requested" even before payment (lead capture).
        // "in_progress" = an assigned artist tapped Start; "completed" = tapped End.
        status: {
            type: String,
            enum: ["requested", "assigned", "paid", "in_progress", "completed", "cancelled"],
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

        // Artist check-in / check-out — the exact instants Start/End were tapped,
        // our source of truth for attendance and overtime. overtimeMinutes = how
        // many minutes past the client's end time the artist actually finished.
        startedAt: { type: Date },
        endedAt: { type: Date },
        overtimeMinutes: { type: Number, default: 0, min: 0 },

        // Free-text for custom requests / the "Custom Quote" escape hatch
        notes: { type: String, trim: true, maxlength: 1000 },
    },
    { timestamps: true }
);

const Booking = mongoose.model("Booking", bookingSchema);

export default Booking;
