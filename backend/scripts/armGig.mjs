/**
 * Test helper for the artist Start/End (check-in / check-out) flow.
 *
 * Rewrites an existing booking's event date + start/end time to "around now" in
 * IST and (if needed) assigns an approved artist, so the time-gated Start button
 * is unlockable immediately — bypassing the "event date must be in the future"
 * rule that blocks same-day bookings from the form.
 *
 * Usage (from backend/):
 *   node scripts/armGig.mjs                       # arms the most recent paid/assigned booking
 *   BOOKING_ID=<id> node scripts/armGig.mjs       # arm a specific booking
 *   START_OFFSET=5  node scripts/armGig.mjs       # start in 5 min  → window OPEN now (default)
 *   START_OFFSET=60 node scripts/armGig.mjs       # start in 60 min → Start still LOCKED (test the lock)
 *   START_OFFSET=-30 DURATION=10 node scripts/armGig.mjs  # ended 20 min ago → test OVERTIME instantly
 *
 * Then log in as the printed artist and watch the dashboard gig card.
 */
import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../src/config/db.js";
import Booking from "../src/models/Booking.js";
import User from "../src/models/User.js";

const IST = 330; // minutes, UTC+5:30
const pad = (n) => String(n).padStart(2, "0");

const run = async () => {
    const startOffset = Number(process.env.START_OFFSET ?? 5); // minutes from now until scheduled start
    const duration = Number(process.env.DURATION ?? 10); // minutes the gig lasts

    await connectDB();

    const booking = process.env.BOOKING_ID
        ? await Booking.findById(process.env.BOOKING_ID)
        : await Booking.findOne({ status: { $in: ["paid", "assigned", "in_progress"] } }).sort({ createdAt: -1 });

    if (!booking) {
        console.error("❌ No booking found. Create & pay one first, or pass BOOKING_ID=<id>.");
        process.exit(1);
    }

    // Shift 'now' into IST so reading the UTC parts gives IST wall-clock values.
    const startIST = new Date(Date.now() + IST * 60000 + startOffset * 60000);
    const endIST = new Date(startIST.getTime() + duration * 60000);

    booking.eventDate = new Date(Date.UTC(startIST.getUTCFullYear(), startIST.getUTCMonth(), startIST.getUTCDate()));
    booking.startTime = `${pad(startIST.getUTCHours())}:${pad(startIST.getUTCMinutes())}`;
    booking.endTime = `${pad(endIST.getUTCHours())}:${pad(endIST.getUTCMinutes())}`;
    booking.status = "assigned";
    booking.startedAt = undefined;
    booking.endedAt = undefined;
    booking.overtimeMinutes = 0;

    // Ensure an approved artist is assigned so it shows on an artist dashboard.
    let artist = booking.assignedArtists?.[0]
        ? await User.findById(booking.assignedArtists[0])
        : null;
    if (!artist) {
        artist = await User.findOne({ role: "artist", artistApproval: "approved" });
        if (!artist) {
            console.error("❌ No approved artist exists. Approve an artist first.");
            process.exit(1);
        }
        booking.assignedArtists = [artist._id];
        booking.assignedAt = new Date();
    }

    await booking.save();

    const opensAt = new Date(Date.UTC(startIST.getUTCFullYear(), startIST.getUTCMonth(), startIST.getUTCDate(),
        startIST.getUTCHours(), startIST.getUTCMinutes()) - IST * 60000 - 15 * 60000);

    console.log("✅ Armed booking", booking._id.toString());
    console.log(`   Event (IST):  start ${booking.startTime}  end ${booking.endTime}`);
    console.log(`   Start unlocks at (IST): ${opensAt.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}`);
    console.log(`   Window is: ${Date.now() >= opensAt.getTime() ? "OPEN now ✅ — press Start" : "LOCKED ⏳ — tests the disabled state"}`);
    console.log(`   Log in as artist: ${artist.email}`);

    await mongoose.connection.close();
    process.exit(0);
};

run().catch((err) => {
    console.error("❌ armGig failed:", err.message);
    process.exit(1);
});
