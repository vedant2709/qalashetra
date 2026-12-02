import mongoose from "mongoose";
import PromoCode from "../../models/PromoCode.js";

const httpError = (message, statusCode) => {
    const e = new Error(message);
    e.statusCode = statusCode;
    return e;
};

const normalize = (code) => String(code).trim().toUpperCase();

/**
 * Pure discount math. Percent is capped by maxDiscount (if set); any discount is
 * capped at the subtotal so the payable can never go below ₹0. Rounded to whole
 * rupees (Razorpay charges in paise off this).
 */
export const computeDiscount = (promo, subtotal) => {
    let d =
        promo.discountType === "percent"
            ? Math.round((subtotal * promo.discountValue) / 100)
            : promo.discountValue;
    if (promo.discountType === "percent" && promo.maxDiscount != null) {
        d = Math.min(d, promo.maxDiscount);
    }
    return Math.max(0, Math.min(d, subtotal));
};

// --- Admin CRUD ---

export const createPromo = async (data, adminId) => {
    const promo = await PromoCode.create({ ...data, code: normalize(data.code), createdBy: adminId });
    return promo;
};

export const listPromos = async () => PromoCode.find().sort({ createdAt: -1 }).lean();

export const updatePromo = async (id, data) => {
    if (!mongoose.isValidObjectId(id)) throw httpError("Promo code not found", 404);
    const promo = await PromoCode.findByIdAndUpdate(id, data, { new: true, runValidators: true });
    if (!promo) throw httpError("Promo code not found", 404);
    return promo;
};

// Give back a reserved use (on remove, or when switching codes). Floors at 0.
const releaseUse = async (code) => {
    if (!code) return;
    await PromoCode.updateOne({ code: normalize(code), usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } });
};

/**
 * Validate a code against a booking and apply it. All checks are server-side;
 * the client only supplies the code string. A use is reserved ATOMICALLY (a
 * conditional $inc) so a single-use code can't be double-spent under a race.
 * The booking must still be unpaid.
 */
export const applyPromoToBooking = async (booking, rawCode) => {
    if (booking.status !== "requested") {
        throw httpError("This booking can no longer be changed", 409);
    }
    // Backfill for bookings created before the subtotal field existed.
    if (booking.subtotal == null) booking.subtotal = booking.totalPrice;
    const code = normalize(rawCode);

    const promo = await PromoCode.findOne({ code, active: true });
    if (!promo) throw httpError("Invalid or inactive promo code", 400);
    if (promo.expiresAt && promo.expiresAt.getTime() <= Date.now()) {
        throw httpError("This promo code has expired", 400);
    }
    if (booking.subtotal < (promo.minOrderValue || 0)) {
        throw httpError(`This code needs a minimum order of ₹${promo.minOrderValue}`, 400);
    }

    const discount = computeDiscount(promo, booking.subtotal);
    if (discount <= 0) throw httpError("This code gives no discount on this booking", 400);

    const alreadyThisCode = booking.promoCode === code;

    // Switching from a different code → release the old reservation first.
    if (booking.promoCode && !alreadyThisCode) await releaseUse(booking.promoCode);

    // Reserve a use (skip if the same code is just being re-applied).
    if (!alreadyThisCode) {
        const filter = { _id: promo._id, active: true };
        if (promo.usageLimit != null) filter.$expr = { $lt: ["$usedCount", "$usageLimit"] };
        const reserved = await PromoCode.findOneAndUpdate(filter, { $inc: { usedCount: 1 } });
        if (!reserved) throw httpError("This promo code has reached its usage limit", 400);
    }

    booking.promoCode = code;
    booking.discountAmount = discount;
    // The welcome offer (if any) still applies — the code stacks on top of it.
    booking.totalPrice = booking.subtotal - (booking.firstBookingDiscount || 0) - discount;
    await booking.save();
    return booking;
};

// Remove a code from a booking and give its use back. Idempotent.
export const removePromoFromBooking = async (booking) => {
    if (booking.status !== "requested") {
        throw httpError("This booking can no longer be changed", 409);
    }
    if (booking.subtotal == null) booking.subtotal = booking.totalPrice;
    if (booking.promoCode) {
        await releaseUse(booking.promoCode);
        booking.promoCode = undefined;
        booking.discountAmount = 0;
        // Removing the code leaves the welcome offer (if any) intact.
        booking.totalPrice = booking.subtotal - (booking.firstBookingDiscount || 0);
        await booking.save();
    }
    return booking;
};
