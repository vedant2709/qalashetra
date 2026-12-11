import mongoose from "mongoose";

/**
 * One row per transactional email we successfully hand to Resend. Lets the admin
 * see total volume and per-category breakdown, and keep an eye on the Resend free
 * tier limits (100/day, 3,000/month) before sends start silently failing.
 */
const emailLogSchema = new mongoose.Schema(
    {
        category: { type: String, required: true, index: true }, // verification | advance_paid | artist_assigned | fully_paid | admin_lead | other
        to: { type: String },
        subject: { type: String },
        sentAt: { type: Date, default: Date.now, index: true },
    },
    { versionKey: false }
);

export default mongoose.model("EmailLog", emailLogSchema);
