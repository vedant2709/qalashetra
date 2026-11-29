/**
 * Create (or promote) the admin user. Admins are NEVER created via public
 * signup — run this once from a trusted environment:
 *
 *   ADMIN_EMAIL=you@site.com ADMIN_PASSWORD=strongpass npm run seed:admin
 *
 * (or set ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME in .env)
 */
import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import User from "../models/User.js";

const run = async () => {
    const email = process.env.ADMIN_EMAIL;
    const password = process.env.ADMIN_PASSWORD;
    const name = process.env.ADMIN_NAME || "Admin";

    if (!email || !password) {
        console.error("❌ Set ADMIN_EMAIL and ADMIN_PASSWORD (env or .env)");
        process.exit(1);
    }

    await connectDB();

    const existing = await User.findOne({ email });
    if (existing) {
        existing.role = "admin";
        existing.password = password; // re-hashed by the model's pre-save hook
        existing.emailVerified = true; // admins are trusted — no verification gate
        await existing.save();
        console.log(`✅ Promoted existing user to admin: ${email}`);
    } else {
        await User.create({ name, email, password, role: "admin", emailVerified: true });
        console.log(`✅ Created admin: ${email}`);
    }

    await mongoose.connection.close();
    process.exit(0);
};

run().catch((err) => {
    console.error("❌ Seed failed:", err.message);
    process.exit(1);
});
