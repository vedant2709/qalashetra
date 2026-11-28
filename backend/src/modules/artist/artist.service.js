import ArtistProfile from "../../models/ArtistProfile.js";
import Booking from "../../models/Booking.js";
import User from "../../models/User.js";
import cloudinary, { configured } from "../../config/cloudinary.js";
import { PLATFORM_COMMISSION_RATE } from "../../config/platform.js";

const httpError = (message, statusCode) => {
    const e = new Error(message);
    e.statusCode = statusCode;
    return e;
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
        status: { $in: ["assigned", "completed"] },
    })
        .sort({ eventDate: 1 })
        .populate("client", "name");

    const gigs = bookings.map((b) => {
        const share = artistShare(b);
        return {
            _id: b._id,
            occasion: b.occasion,
            guestCount: b.guestCount,
            eventDate: b.eventDate,
            location: b.location,
            items: b.items,
            status: b.status,
            clientName: b.client?.name || "Host",
            artistCount: b.assignedArtists.length,
            totalPrice: b.totalPrice,
            fee: share.fee,
            payout: share.payout,
        };
    });

    const sum = (list) => list.reduce((s, g) => s + g.payout, 0);
    const upcoming = sum(gigs.filter((g) => g.status === "assigned"));
    const earned = sum(gigs.filter((g) => g.status === "completed"));

    return {
        gigs,
        earnings: {
            commissionRate: PLATFORM_COMMISSION_RATE,
            upcoming, // assigned, not yet completed
            earned, // completed
            lifetime: upcoming + earned,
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
