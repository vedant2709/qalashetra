import mongoose from "mongoose";
import Booking from "../../models/Booking.js";
import User from "../../models/User.js";
import ArtistProfile from "../../models/ArtistProfile.js";
import EmailLog from "../../models/EmailLog.js";
import { PLATFORM_COMMISSION_RATE } from "../../config/platform.js";
import { sendMail } from "../../config/mailer.js";
import { sendWhatsApp, isWhatsAppConfigured } from "../../config/whatsapp.js";
import { artistAssignedEmail, balancePaidEmail } from "../../utils/emailTemplates.js";
import { artistAssignedWhatsApp } from "../../utils/whatsappMessages.js";

const httpError = (message, statusCode) => {
    const e = new Error(message);
    e.statusCode = statusCode;
    return e;
};

// [startOfDay, nextDay) in UTC for an event date — mirrors the availability model
// (one gig per artist per calendar day).
const dayRange = (date) => {
    const d = new Date(date);
    const start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);
    return { start, end };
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
    }).select("_id name");
    if (artists.length !== uniqueIds.length) {
        throw httpError("One or more artists are not found, not an artist, or not approved", 400);
    }

    // Double-booking guard: an artist can only do one gig per calendar day. Reject
    // if any chosen artist is already committed to ANOTHER booking that same day.
    // (This is where availability is actually enforced — the client-side check is
    // only advisory.)
    const { start, end } = dayRange(booking.eventDate);
    const conflicts = await Booking.find({
        _id: { $ne: booking._id },
        eventDate: { $gte: start, $lt: end },
        status: { $in: ["assigned", "in_progress", "completed"] },
        assignedArtists: { $in: uniqueIds },
    }).select("assignedArtists");

    const busyIds = new Set();
    for (const c of conflicts) {
        for (const a of c.assignedArtists) {
            if (uniqueIds.includes(a.toString())) busyIds.add(a.toString());
        }
    }
    if (busyIds.size) {
        const names = artists.filter((a) => busyIds.has(a._id.toString())).map((a) => a.name);
        throw httpError(
            `Already booked for another event on this date: ${names.join(", ")}. Choose another artist or date.`,
            409
        );
    }

    const wasAlreadyAssigned = booking.status === "assigned";
    booking.assignedArtists = uniqueIds;
    booking.status = "assigned";
    booking.assignedAt = new Date();
    await booking.save();

    // Let the client know their artist is confirmed (not on a re-assign, to avoid
    // re-notifying). All notifications are best-effort — never fail the assignment.
    if (!wasAlreadyAssigned) {
        try {
            await booking.populate("client", "name email phone");
        } catch { /* ignore populate errors */ }
        const client = booking.client;

        if (client?.email) {
            try {
                const mail = artistAssignedEmail({ name: client.name, booking });
                await sendMail({ to: client.email, ...mail, category: "artist_assigned" });
            } catch (err) {
                console.error("✉️  Artist-assigned email failed:", err.message);
            }
        }
        const toPhone = client?.phone || booking.phone;
        if (toPhone && isWhatsAppConfigured()) {
            try {
                const wa = artistAssignedWhatsApp({ name: client?.name, booking });
                await sendWhatsApp({ to: toPhone, ...wa });
            } catch (err) {
                console.error("💬 Artist-assigned WhatsApp failed:", err.message);
            }
        }
    }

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
    }).select("totalPrice assignedArtists status paymentStatus balanceAmount");

    const bucket = () => ({ count: 0, revenue: 0, platformCut: 0, artistPayouts: 0 });
    const completed = bucket();
    const upcoming = bucket();
    let outstandingBalance = 0; // earned/collected-partial but balance not yet in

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

        // 60% balance that's been confirmed but not yet collected.
        if (b.paymentStatus === "advance_paid") outstandingBalance += b.balanceAmount || 0;
    }

    return { commissionRate: PLATFORM_COMMISSION_RATE, completed, upcoming, outstandingBalance };
};

// Admin records the balance as collected in cash/offline (the online fallback).
export const markBalanceCollected = async (bookingId) => {
    if (!mongoose.isValidObjectId(bookingId)) throw httpError("Booking not found", 404);
    const booking = await Booking.findById(bookingId);
    if (!booking) throw httpError("Booking not found", 404);
    if (booking.status !== "completed" || booking.paymentStatus !== "advance_paid") {
        throw httpError("Balance can only be collected on a completed, advance-paid booking", 409);
    }
    booking.paymentStatus = "fully_paid";
    booking.payment.balance = { ...booking.payment?.balance, paidAt: new Date(), method: "cash" };
    await booking.save();

    // Receipt to the client — same "fully paid" email as the online path. Best-effort.
    try {
        await booking.populate("client", "name email");
        if (booking.client?.email) {
            const mail = balancePaidEmail({ name: booking.client.name, booking });
            await sendMail({ to: booking.client.email, ...mail, category: "fully_paid" });
        }
    } catch (err) {
        console.error("✉️  Balance-paid (cash) email failed:", err.message);
    }
    return booking;
};

// Email usage stats — total volume + per-category + today/month vs Resend caps.
export const getEmailStats = async () => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [total, today, thisMonth, byCat] = await Promise.all([
        EmailLog.countDocuments({}),
        EmailLog.countDocuments({ sentAt: { $gte: startOfToday } }),
        EmailLog.countDocuments({ sentAt: { $gte: startOfMonth } }),
        EmailLog.aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }]),
    ]);

    const byCategory = {};
    for (const r of byCat) byCategory[r._id] = r.count;

    // Resend free-tier limits — surfaced so admin sees headroom before silent fails.
    return { total, today, thisMonth, byCategory, caps: { daily: 100, monthly: 3000 } };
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
