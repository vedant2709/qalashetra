import mongoose from "mongoose";
import Booking from "../../models/Booking.js";
import User from "../../models/User.js";
import ArtistProfile from "../../models/ArtistProfile.js";
import { PLATFORM_COMMISSION_RATE } from "../../config/platform.js";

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
    in_progress: ["completed", "cancelled"], // artist started; admin can still close/cancel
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

export const listArtists = async ({ status } = {}) => {
    const filter = { role: "artist" };
    if (status) filter.artistApproval = status;

    const users = await User.find(filter)
        .select("name email phone role artistApproval createdAt")
        .sort({ createdAt: -1 })
        .lean();

    // Attach each artist's profile (city, services, portfolio, tier) if they have one
    const profiles = await ArtistProfile.find({ user: { $in: users.map((u) => u._id) } }).lean();
    const byUser = {};
    for (const p of profiles) byUser[p.user.toString()] = p;

    return users.map((u) => ({
        _id: u._id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        role: u.role,
        createdAt: u.createdAt,
        approval: u.artistApproval || "pending",
        profile: byUser[u._id.toString()] || null,
    }));
};

export const setApproval = async (artistId, status) => {
    if (!mongoose.isValidObjectId(artistId)) throw httpError("Artist not found", 404);
    const user = await User.findOne({ _id: artistId, role: "artist" });
    if (!user) throw httpError("Artist not found", 404);

    user.artistApproval = status;
    await user.save();
    return { id: user._id, name: user.name, email: user.email, approval: user.artistApproval };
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

    // Every id must exist, be an artist, AND be APPROVED — no partial assignment
    const uniqueIds = [...new Set(artistIds)];
    const artists = await User.find({
        _id: { $in: uniqueIds },
        role: "artist",
        artistApproval: "approved",
    }).select("_id");
    if (artists.length !== uniqueIds.length) {
        throw httpError("One or more artists are not found, not an artist, or not approved", 400);
    }

    booking.assignedArtists = uniqueIds;
    booking.status = "assigned";
    booking.assignedAt = new Date();
    await booking.save();
    return booking;
};

/**
 * Platform earnings — the admin's view of the commission cut. Mirrors the exact
 * per-artist split each artist sees on their dashboard (equal share of the total,
 * minus commission), so the platform cut here always ties out with artist payouts.
 *   completed = money already earned (events that finished)
 *   upcoming  = collected but the event hasn't completed yet (paid/assigned/in-progress)
 */
export const getEarnings = async () => {
    const bookings = await Booking.find({
        status: { $in: ["paid", "assigned", "in_progress", "completed"] },
    }).select("totalPrice assignedArtists status");

    const bucket = () => ({ count: 0, revenue: 0, platformCut: 0, artistPayouts: 0 });
    const completed = bucket();
    const upcoming = bucket();

    for (const b of bookings) {
        const n = b.assignedArtists?.length || 1;
        const share = b.totalPrice / n;
        const feePer = Math.round(share * PLATFORM_COMMISSION_RATE);
        const payoutPer = Math.round(share) - feePer;

        const target = b.status === "completed" ? completed : upcoming;
        target.count += 1;
        target.revenue += b.totalPrice;
        target.platformCut += feePer * n;
        target.artistPayouts += payoutPer * n;
    }

    return { commissionRate: PLATFORM_COMMISSION_RATE, completed, upcoming };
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
