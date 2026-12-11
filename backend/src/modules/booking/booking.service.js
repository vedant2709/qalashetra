import mongoose from "mongoose";
import Booking from "../../models/Booking.js";
import User from "../../models/User.js";
import { CATALOG } from "../../config/catalog.js";
import { FIRST_BOOKING_DISCOUNT_PERCENT } from "../../config/platform.js";
import { sendMail } from "../../config/mailer.js";
import { sendWhatsApp, isWhatsAppConfigured } from "../../config/whatsapp.js";
import { adminLeadEmail } from "../../utils/emailTemplates.js";
import { adminLeadWhatsApp } from "../../utils/whatsappMessages.js";

const httpError = (message, statusCode) => {
    const e = new Error(message);
    e.statusCode = statusCode;
    return e;
};

// Alert the Qalashetra team about a new warm lead (callback / WhatsApp request)
// so someone calls the client — email now, plus WhatsApp to each configured team
// number once the Cloud API is live. Entirely best-effort.
const notifyTeamOfLead = async (booking, client) => {
    const to = process.env.ADMIN_NOTIFY_EMAIL;
    if (to) {
        try {
            await sendMail({ to, ...adminLeadEmail({ booking, client }), category: "admin_lead" });
        } catch (err) {
            console.error("✉️  Lead email failed:", err.message);
        }
    }

    const numbers = (process.env.WHATSAPP_ADMIN_NUMBERS || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (numbers.length && isWhatsAppConfigured()) {
        const wa = adminLeadWhatsApp({ booking, client });
        for (const num of numbers) {
            try {
                await sendWhatsApp({ to: num, ...wa });
            } catch (err) {
                console.error(`💬 Lead WhatsApp to ${num} failed:`, err.message);
            }
        }
    }
};

export const createBooking = async (client, input) => {
    const { occasion, guestCount, phone, eventDate, startTime, endTime, location, contactPreference, notes, items } = input;

    // Backfill the client's profile phone from their first booking that has one,
    // so future bookings + WhatsApp/callback outreach have a number on file.
    if (phone && !client.phone) {
        await User.updateOne({ _id: client._id, $or: [{ phone: { $exists: false } }, { phone: "" }] }, { $set: { phone } });
    }

    // Single-artist model: every booking is staffed by exactly one artist.
    const recommendedArtists = 1;

    // Build each line item FROM THE CATALOG — prices never come from the client
    const builtItems = items.map((sel) => {
        const service = CATALOG[sel.service];
        if (!service) throw httpError(`Unknown service: ${sel.service}`, 400);
        if (service.comingSoon) throw httpError(`${service.label} isn't available for booking yet`, 400);

        const pkg = service.packages[sel.packageId];
        if (!pkg) throw httpError(`Unknown package "${sel.packageId}" for ${sel.service}`, 400);

        // Always one artist per service — any client-sent quantity is ignored.
        const quantity = 1;

        return {
            service: sel.service,
            pricingType: service.pricingType,
            packageId: sel.packageId,
            packageLabel: pkg.label,
            unitPrice: pkg.price,          // snapshot from catalog
            quantity,
            lineTotal: pkg.price * quantity,
        };
    });

    const subtotal = builtItems.reduce((sum, it) => sum + it.lineTotal, 0);

    // One-time welcome offer: auto-apply 10% off if this client's email hasn't
    // yet claimed it. It stays a quote until the booking is paid (that's when the
    // offer is actually consumed — see markBookingPaid), so an abandoned, unpaid
    // booking never burns it.
    const firstBookingDiscount = client.firstBookingDiscountUsed
        ? 0
        : Math.round((subtotal * FIRST_BOOKING_DISCOUNT_PERCENT) / 100);

    // status defaults to "requested" (lead captured before payment).
    // No promo yet → payable == subtotal − any welcome discount; a promo later
    // stacks on top and lowers totalPrice further.
    const booking = await Booking.create({
        client: client._id,
        occasion,
        guestCount,
        phone,
        eventDate,
        startTime,
        endTime,
        location,
        items: builtItems,
        recommendedArtists,
        subtotal,
        firstBookingDiscount,
        discountAmount: 0,
        totalPrice: subtotal - firstBookingDiscount,
        contactPreference: contactPreference ?? "pay",
        notes,
    });

    // Warm leads (callback / WhatsApp) need a human to reach out — ping the team.
    // Fire-and-forget so it never slows down or fails the booking response.
    if (["whatsapp", "callback"].includes(booking.contactPreference)) {
        notifyTeamOfLead(booking, client).catch((err) => console.error("Lead notify failed:", err.message));
    }

    return booking;
};

export const getMyBookings = async (clientId) => {
    return Booking.find({ client: clientId }).sort({ createdAt: -1 });
};

export const getBookingById = async (bookingId, user) => {
    // Guard against CastError (invalid ObjectId) → treat as not found, not 500
    if (!mongoose.isValidObjectId(bookingId)) throw httpError("Booking not found", 404);

    const booking = await Booking.findById(bookingId);
    if (!booking) throw httpError("Booking not found", 404);

    // Only the owner or an admin may view it
    const isOwner = booking.client.toString() === user._id.toString();
    if (!isOwner && user.role !== "admin") {
        throw httpError("Not authorized to view this booking", 403);
    }

    return booking;
};
