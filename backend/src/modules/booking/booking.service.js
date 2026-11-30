import mongoose from "mongoose";
import Booking from "../../models/Booking.js";
import { CATALOG, GUESTS_PER_ARTIST } from "../../config/catalog.js";

const httpError = (message, statusCode) => {
    const e = new Error(message);
    e.statusCode = statusCode;
    return e;
};

export const createBooking = async (clientId, input) => {
    const { occasion, guestCount, eventDate, location, contactPreference, notes, items } = input;

    // Staffing recommendation (mockup rule): one artist per N guests, min 1
    const recommendedArtists = Math.max(1, Math.ceil(guestCount / GUESTS_PER_ARTIST));

    // Build each line item FROM THE CATALOG — prices never come from the client
    const builtItems = items.map((sel) => {
        const service = CATALOG[sel.service];
        if (!service) throw httpError(`Unknown service: ${sel.service}`, 400);

        const pkg = service.packages[sel.packageId];
        if (!pkg) throw httpError(`Unknown package "${sel.packageId}" for ${sel.service}`, 400);

        // Team-sized services default to the recommended artist count; others to 1
        const quantity = sel.quantity ?? (service.teamSized ? recommendedArtists : 1);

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

    // status defaults to "requested" (lead captured before payment).
    // No promo yet → payable == subtotal; a promo later lowers totalPrice.
    return Booking.create({
        client: clientId,
        occasion,
        guestCount,
        eventDate,
        location,
        items: builtItems,
        recommendedArtists,
        subtotal,
        discountAmount: 0,
        totalPrice: subtotal,
        contactPreference: contactPreference ?? "pay",
        notes,
    });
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
