/**
 * Pre-event reminder emails. Finds confirmed bookings happening on the target day
 * (default: tomorrow, IST) that haven't been reminded yet, emails the client, and
 * stamps reminderSentAt so it never double-sends.
 *
 * Run daily via a scheduler (Render Cron Job, system cron, etc.):
 *   node scripts/sendReminders.mjs
 *
 * Options (env):
 *   REMIND_DAYS_AHEAD=1   # how many days before the event to remind (default 1)
 *   DRY_RUN=1             # list who would be emailed, don't send or stamp
 */
import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../src/config/db.js";
import Booking from "../src/models/Booking.js";
import { sendMail } from "../src/config/mailer.js";
import { sendWhatsApp, isWhatsAppConfigured } from "../src/config/whatsapp.js";
import { eventReminderEmail } from "../src/utils/emailTemplates.js";
import { eventReminderWhatsApp } from "../src/utils/whatsappMessages.js";

const IST = 330; // minutes, UTC+5:30

const run = async () => {
    const daysAhead = Number(process.env.REMIND_DAYS_AHEAD ?? 1);
    const dryRun = !!process.env.DRY_RUN;

    await connectDB();

    // Target calendar day in IST → match against eventDate (stored as that day's
    // UTC midnight). Shift 'now' into IST so its UTC parts are IST calendar values.
    const istNow = new Date(Date.now() + IST * 60000);
    const start = new Date(Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate() + daysAhead));
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);

    const bookings = await Booking.find({
        eventDate: { $gte: start, $lt: end },
        status: { $in: ["paid", "assigned", "in_progress"] },
        reminderSentAt: { $exists: false },
    }).populate("client", "name email phone");

    console.log(`🔔 ${bookings.length} booking(s) to remind for ${start.toISOString().slice(0, 10)}${dryRun ? " (dry run)" : ""}`);

    let sent = 0;
    for (const b of bookings) {
        const client = b.client;
        const phone = client?.phone || b.phone; // booking phone as fallback
        if (!client?.email && !phone) continue;
        if (dryRun) {
            console.log(`   would remind: ${client?.email || phone} (${b._id})`);
            continue;
        }

        let ok = false; // stamp only if at least one channel went through
        if (client.email) {
            try {
                await sendMail({ to: client.email, ...eventReminderEmail({ name: client.name, booking: b }) });
                ok = true;
            } catch (err) {
                console.error(`   ✗ email ${client.email} (${b._id}): ${err.message}`);
            }
        }
        if (phone && isWhatsAppConfigured()) {
            try {
                const wa = eventReminderWhatsApp({ name: client?.name, booking: b });
                await sendWhatsApp({ to: phone, ...wa });
                ok = true;
            } catch (err) {
                console.error(`   ✗ whatsapp ${phone} (${b._id}): ${err.message}`);
            }
        }

        if (ok) {
            b.reminderSentAt = new Date();
            await b.save();
            sent += 1;
        }
    }

    if (!dryRun) console.log(`✅ Sent ${sent} reminder(s)`);
    await mongoose.connection.close();
    process.exit(0);
};

run().catch((err) => {
    console.error("❌ sendReminders failed:", err.message);
    process.exit(1);
});
