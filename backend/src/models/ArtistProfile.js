import mongoose from "mongoose";
import { CATALOG } from "../config/catalog.js";

const SERVICE_KEYS = Object.keys(CATALOG); // services an artist can offer

const artistProfileSchema = new mongoose.Schema(
    {
        // One profile per artist user
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true,
            index: true,
        },
        bio: { type: String, trim: true, maxlength: 1000 },
        city: { type: String, trim: true, maxlength: 100 },
        services: [{ type: String, enum: SERVICE_KEYS }],

        // Uploaded portfolio PDF (stored on Cloudinary)
        portfolio: {
            url: { type: String },
            publicId: { type: String }, // for future replace/delete
            uploadedAt: { type: Date },
        },

        availability: { type: Boolean, default: true },

        // Quality signals — set by admin later; feed the Assign screen ranking
        tier: { type: String, enum: ["new", "rising", "pro", "elite"], default: "new" },
        rating: { type: Number, default: 0, min: 0, max: 5 },
        ratingsCount: { type: Number, default: 0 },
        strikes: { type: Number, default: 0 },
    },
    { timestamps: true }
);

const ArtistProfile = mongoose.model("ArtistProfile", artistProfileSchema);

export default ArtistProfile;
