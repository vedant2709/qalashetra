import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Name is required"],
            trim: true,
        },
        email: {
            type: String,
            required: [true, "Email is required"],
            unique: true,
            lowercase: true,
            trim: true,
        },
        password: {
            type: String,
            required: [true, "Password is required"],
            minlength: [6, "Password must be at least 6 characters"],
            select: false,
        },
        phone: {
            type: String,
            trim: true,
        },
        role: {
            type: String,
            enum: ["client", "artist", "admin"],
            default: "client",
        },
        // Only meaningful for artists. Flow: draft (filling profile) → pending
        // (submitted for review) → approved / rejected (admin decides).
        artistApproval: {
            type: String,
            enum: ["draft", "pending", "approved", "rejected"],
        },

        // First-booking 10% offer: flipped true once this client PAYS a booking
        // that carried the welcome discount. Keyed to the user (and thus their
        // unique email), so the offer can never be claimed a second time.
        firstBookingDiscountUsed: { type: Boolean, default: false },

        // --- Email verification (soft gate) ---
        // Unverified users can log in, but are blocked from booking/paying until
        // they click the link we email at signup.
        emailVerified: { type: Boolean, default: false },
        // SHA-256 of the emailed link token + its expiry. select:false so it never
        // ships in normal queries. Cleared once the email is verified.
        emailVerifyTokenHash: { type: String, select: false },
        emailVerifyExpires: { type: Date, select: false },
        // SHA-256 of the emailed 6-digit code (in-page verification), plus a
        // wrong-guess counter we lock on to stop brute-forcing the code.
        emailVerifyCodeHash: { type: String, select: false },
        emailVerifyAttempts: { type: Number, default: 0, select: false },

        // --- Refresh tokens (rotation + multi-device) ---
        // One entry per active session. We store only the SHA-256 hash of each
        // refresh token; the raw value lives in the user's httpOnly cookie.
        // Rotating on every refresh means a stolen-and-replayed token fails
        // because its hash is already gone.
        refreshTokens: {
            type: [
                {
                    _id: false,
                    tokenHash: { type: String, required: true },
                    expiresAt: { type: Date, required: true },
                    createdAt: { type: Date, default: Date.now },
                },
            ],
            select: false,
            default: [],
        },
    },
    { timestamps: true }
);

// Hash the password automatically BEFORE saving to the database
userSchema.pre("save", async function () {
    if (!this.isModified("password")) return;  // just return — no next()
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    // function resolving IS the "done" signal — no next() needed
});

// Instance method: check a plaintext password against the stored hash
userSchema.methods.comparePassword = async function (candidatePassword) {
    return bcrypt.compare(candidatePassword, this.password);
};

const User = mongoose.model("User", userSchema);

export default User;