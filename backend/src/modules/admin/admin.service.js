import mongoose from "mongoose";
import Booking from "../../models/Booking.js";
import User from "../../models/User.js";

const httpError = (message, statusCode) => {
    const e = new Error(message);
    e.statusCode = statusCode;
    return e;
};

// Which status changes are allowed from each current status.
// Pay-first flow: requested → paid → assigned → completed.
// (paid → assigned happens via the assign action below, not updateStatus.)
const ALLOWED_TRANSITIONS = {
    requested: ["paid", "cancelled"],
    paid: ["cancelled"],
    assigned: ["completed", "cancelled"],
    completed: [],
    cancelled: [],
};

export const listBookings = async ({ status, contactPreference } = {}) => {
    const filter = {};
    if (status) filter.status = status;
    if (contactPreference) filter.contactPreference = contactPreference;
    return Booking.find(filter)
        .sort({ createdAt: -1 })
        .populate("client", "name email phone");
};

// Leads = requested bookings where the host chose to talk, not pay
export const listLeads = async () => {
    return Booking.find({
        status: "requested",
        contactPreference: { $in: ["whatsapp", "callback"] },
    })
        .sort({ createdAt: -1 })
        .populate("client", "name email phone");
};

export const listArtists = async () => {
    return User.find({ role: "artist" }).select("name email phone role createdAt");
};

export const assignArtists = async (bookingId, artistIds) => {
    if (!mongoose.isValidObjectId(bookingId)) throw httpError("Booking not found", 404);

    const booking = await Booking.findById(bookingId);
    if (!booking) throw httpError("Booking not found", 404);

    // Pay-first: only a PAID booking can be assigned (or an already-assigned one re-assigned)
    if (!["paid", "assigned"].includes(booking.status)) {
        throw httpError(`Cannot assign a booking that is ${booking.status} — it must be paid first`, 409);
    }

    // Reject malformed ids before hitting the DB
    if (artistIds.some((id) => !mongoose.isValidObjectId(id))) {
        throw httpError("One or more artistIds are invalid", 400);
    }

    // Every id must exist AND actually be an artist — no partial assignment
    const uniqueIds = [...new Set(artistIds)];
    const artists = await User.find({ _id: { $in: uniqueIds }, role: "artist" }).select("_id");
    if (artists.length !== uniqueIds.length) {
        throw httpError("One or more artists not found or not an artist", 400);
    }

    booking.assignedArtists = uniqueIds;
    booking.status = "assigned";
    booking.assignedAt = new Date();
    await booking.save();
    return booking;
};

export const updateStatus = async (bookingId, status) => {
    if (!mongoose.isValidObjectId(bookingId)) throw httpError("Booking not found", 404);

    const booking = await Booking.findById(bookingId);
    if (!booking) throw httpError("Booking not found", 404);

    const allowed = ALLOWED_TRANSITIONS[booking.status] || [];
    if (!allowed.includes(status)) {
        throw httpError(`Cannot change status from ${booking.status} to ${status}`, 409);
    }

    booking.status = status;
    await booking.save();
    return booking;
};
