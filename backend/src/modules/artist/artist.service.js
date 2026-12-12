import mongoose from "mongoose";
import ArtistProfile from "../../models/ArtistProfile.js";
import Booking from "../../models/Booking.js";
import User from "../../models/User.js";
import cloudinary, { configured } from "../../config/cloudinary.js";
import {
    PLATFORM_COMMISSION_RATE,
    CHECKIN_GRACE_MINUTES,
    MAX_OVERTIME_MINUTES,
    IST_OFFSET_MINUTES,
} from "../../config/platform.js";

const httpError = (message, statusCode) => {
    const e = new Error(message);
    e.statusCode = statusCode;
    return e;
};

// Absolute instant for a wall-clock "HH:mm" on the booking's event day, read in
// IST (clients enter local Indian times; eventDate holds the calendar day). We
// take the day from eventDate's UTC parts and shift the chosen time back by the
// IST offset to get the true UTC instant.
const eventInstant = (eventDate, hhmm) => {
    const [h, m] = String(hhmm).split(":").map(Number);
    const d = new Date(eventDate);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), h, m) - IST_OFFSET_MINUTES * 60000);
};

const fmtIST = (d) =>
    d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

// Load a booking that is actually assigned to this artist, or 404.
const loadMyGig = async (userId, bookingId) => {
    if (!mongoose.isValidObjectId(bookingId)) throw httpError("Gig not found", 404);
    const booking = await Booking.findOne({ _id: bookingId, assignedArtists: userId });
    if (!booking) throw httpError("Gig not found or not assigned to you", 404);
    return booking;
};

// Artist taps Start. Allowed only once the window opens (15 min before the
// client's start time); the server is authoritative so a tampered device clock
// can't unlock it early. Records the exact tap time.
export const startGig = async (userId, bookingId) => {
    const booking = await loadMyGig(userId, bookingId);
    if (booking.status !== "assigned") {
        throw httpError(`This gig can't be started — it is ${booking.status}`, 409);
    }
    if (!booking.startTime) throw httpError("This booking has no start time set", 409);

    const opensAt = new Date(eventInstant(booking.eventDate, booking.startTime).getTime() - CHECKIN_GRACE_MINUTES * 60000);
    if (Date.now() < opensAt.getTime()) {
        throw httpError(`Too early — you can start from ${fmtIST(opensAt)} (15 min before the event)`, 409);
    }

    booking.startedAt = new Date();
    booking.status = "in_progress";
    await booking.save();
    return booking;
};

// Artist taps End. Allowed any time after they've started (early finishes are
// fine). Records the exact tap time and how many minutes past the scheduled end
// it was — anything beyond the grace window is billable overtime.
export const endGig = async (userId, bookingId) => {
    const booking = await loadMyGig(userId, bookingId);
    if (booking.status !== "in_progress") {
        throw httpError(`This gig can't be ended — it is ${booking.status}`, 409);
    }

    const now = new Date();
    booking.endedAt = now;
    if (booking.endTime) {
        const end = eventInstant(booking.eventDate, booking.endTime);
        const raw = Math.max(0, Math.round((now.getTime() - end.getTime()) / 60000));
        // Cap so a forgotten check-out doesn't record absurd overtime.
        booking.overtimeMinutes = Math.min(raw, MAX_OVERTIME_MINUTES);
    }
    booking.status = "completed";
    await booking.save();
    return booking;
};

export const getMyProfile = async (userId) => {
    return ArtistProfile.findOne({ user: userId });
};

// Artist submits their completed profile for admin review (draft → pending).
export const submitForApproval = async (user) => {
    if (!["draft", "rejected"].includes(user.artistApproval)) {
        throw httpError(`Nothing to submit — your status is ${user.artistApproval}`, 409);
    }
    const profile = await ArtistProfile.findOne({ user: user._id });
    if (!profile?.bio || !profile?.services?.length || !profile?.portfolio?.url) {
        throw httpError("Add your bio, at least one service, and a portfolio PDF before submitting", 400);
    }
    const updated = await User.findByIdAndUpdate(
        user._id,
        { artistApproval: "pending" },
        { new: true }
    );
    return { approval: updated.artistApproval };
};

// One artist's take from a booking: equal split of the total, minus commission.
const artistShare = (booking) => {
    const artists = booking.assignedArtists?.length || 1;
    const gross = booking.totalPrice / artists;
    const fee = Math.round(gross * PLATFORM_COMMISSION_RATE);
    return { gross: Math.round(gross), fee, payout: Math.round(gross) - fee };
};

export const getDashboard = async (userId) => {
    const bookings = await Booking.find({
        assignedArtists: userId,
        status: { $in: ["assigned", "in_progress", "completed"] },
    })
        .sort({ eventDate: 1 })
        .populate("client", "name");

    const gigs = bookings.map((b) => {
        const share = artistShare(b);
        // Payout is only "paid" once the platform has collected the FULL amount
        // from the client (fully_paid). A completed-but-unpaid gig is "processing".
        const payoutState =
            b.status === "completed"
                ? b.paymentStatus === "fully_paid"
                    ? "paid"
                    : "processing"
                : "upcoming";
        return {
            _id: b._id,
            occasion: b.occasion,
            guestCount: b.guestCount,
            eventDate: b.eventDate,
            startTime: b.startTime,
            endTime: b.endTime,
            location: b.location,
            items: b.items,
            status: b.status,
            paymentStatus: b.paymentStatus,
            payoutState,
            startedAt: b.startedAt,
            endedAt: b.endedAt,
            overtimeMinutes: b.overtimeMinutes,
            clientName: b.client?.name || "Host",
            artistCount: b.assignedArtists.length,
            totalPrice: b.totalPrice,
            fee: share.fee,
            payout: share.payout,
        };
    });

    const sumBy = (pred) => gigs.filter(pred).reduce((s, g) => s + g.payout, 0);
    const upcoming = sumBy((g) => g.payoutState === "upcoming"); // assigned / in-progress
    const processing = sumBy((g) => g.payoutState === "processing"); // done, client not fully paid
    const earned = sumBy((g) => g.payoutState === "paid"); // done AND fully paid → yours

    return {
        gigs,
        earnings: {
            commissionRate: PLATFORM_COMMISSION_RATE,
            upcoming,
            processing,
            earned,
            lifetime: upcoming + processing + earned,
            gigCount: gigs.length,
        },
    };
};

export const updateProfile = async (userId, data) => {
    // Upsert: create the profile on first save, update thereafter
    return ArtistProfile.findOneAndUpdate(
        { user: userId },
        { $set: data },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
};

export const uploadPortfolio = (user, file) => {
    if (!configured) throw httpError("File uploads are not configured", 503);
    if (!file) throw httpError("No PDF file uploaded", 400);

    // Recognizable, stable name: "<artist-name>-<userId>". One per artist, so a
    // re-upload OVERWRITES the same asset (no random files piling up).
    const safeName =
        (user.name || "artist").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30) ||
        "artist";
    const publicId = `${safeName}-${user._id}`;

    return new Promise((resolve, reject) => {
        // resource_type "raw" (no .pdf extension) delivers without hitting
        // Cloudinary's default PDF-delivery block. The file downloads on click;
        // to open PDFs inline instead, enable "Allow delivery of PDF and ZIP
        // files" in Cloudinary Settings → Security.
        const stream = cloudinary.uploader.upload_stream(
            {
                resource_type: "raw",
                folder: "qalashetra/portfolios",
                public_id: publicId,
                overwrite: true,
                unique_filename: false,
                use_filename: false,
            },
            async (error, result) => {
                if (error) {
                    console.error("Cloudinary upload error:", error?.message || error);
                    return reject(httpError("Upload failed, please retry", 502));
                }
                try {
                    const profile = await ArtistProfile.findOneAndUpdate(
                        { user: user._id },
                        {
                            $set: {
                                portfolio: {
                                    url: result.secure_url,
                                    publicId: result.public_id,
                                    uploadedAt: new Date(),
                                },
                            },
                        },
                        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
                    );
                    resolve(profile);
                } catch (e) {
                    reject(e);
                }
            }
        );
        stream.end(file.buffer);
    });
};
