import Booking from "../../models/Booking.js";
import User from "../../models/User.js";
import ArtistProfile from "../../models/ArtistProfile.js";
import { CATALOG } from "../../config/catalog.js";

const SERVICE_KEYS = Object.keys(CATALOG);

const httpError = (message, statusCode) => {
    const e = new Error(message);
    e.statusCode = statusCode;
    return e;
};

// An artist is "busy" on a date only once they've actually been ASSIGNED to a
// gig that day (one gig per artist per date, v1 rule). A paid-but-unassigned
// booking does NOT make anyone busy — the artist is free until admin assigns him.
const BUSY_STATUSES = ["assigned", "in_progress", "completed"];

// [startOfDay, nextDay) in UTC for a YYYY-MM-DD (or any date-ish) input.
const dayRange = (input) => {
    const d = new Date(input);
    if (Number.isNaN(d.getTime())) throw httpError("A valid date is required", 400);
    const start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);
    return { start, end };
};

// artistIds offering each service, limited to approved + available artists.
const getArtistIdsByService = async () => {
    const profiles = await ArtistProfile.find({ availability: true }).select("user services").lean();
    const approved = await User.find({
        _id: { $in: profiles.map((p) => p.user) },
        role: "artist",
        artistApproval: "approved",
    })
        .select("_id")
        .lean();
    const approvedSet = new Set(approved.map((u) => u._id.toString()));

    const byService = Object.fromEntries(SERVICE_KEYS.map((k) => [k, []]));
    for (const p of profiles) {
        const uid = p.user.toString();
        if (!approvedSet.has(uid)) continue;
        for (const s of p.services || []) if (s in byService) byService[s].push(uid);
    }
    return byService;
};

// Set of artist userIds already committed to a gig on `date` (assigned/completed).
const getBusyArtistIds = async (date) => {
    const { start, end } = dayRange(date);
    const bookings = await Booking.find({
        eventDate: { $gte: start, $lt: end },
        status: { $in: BUSY_STATUSES },
        assignedArtists: { $exists: true, $ne: [] },
    })
        .select("assignedArtists")
        .lean();

    const busy = new Set();
    for (const b of bookings) for (const id of b.assignedArtists || []) busy.add(id.toString());
    return busy;
};

/**
 * Per-service availability for a date. Purely informational — nothing is held.
 *   total:     how many artists offer the service
 *   remaining: how many of them aren't already assigned to a gig that day
 *   available: remaining > 0
 */
export const getAvailability = async (date) => {
    const [byService, busy] = await Promise.all([getArtistIdsByService(), getBusyArtistIds(date)]);
    const services = {};
    for (const k of SERVICE_KEYS) {
        const ids = byService[k];
        const remaining = ids.filter((id) => !busy.has(id)).length;
        services[k] = { label: CATALOG[k].label, total: ids.length, remaining, available: remaining > 0 };
    }
    return { date: dayRange(date).start.toISOString().slice(0, 10), services };
};
