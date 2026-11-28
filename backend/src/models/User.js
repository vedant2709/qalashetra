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