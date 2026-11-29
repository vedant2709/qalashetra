/**
 * Send one real email through the configured SMTP transport to confirm
 * deliverability — without creating a fake signup.
 *
 *   npm run test:email -- you@example.com
 */
import "dotenv/config";
import { sendMail, isMailConfigured } from "../src/config/mailer.js";
import { verificationEmail } from "../src/utils/emailTemplates.js";

const to = process.argv[2];
if (!to) {
    console.error("Usage: npm run test:email -- <recipient@example.com>");
    process.exit(1);
}

if (!isMailConfigured()) {
    console.error("❌ SMTP is not configured — set SMTP_HOST / SMTP_USER / SMTP_PASS in .env");
    process.exit(1);
}

const mail = verificationEmail({
    name: "there",
    verifyUrl: `${process.env.CLIENT_URL || "http://localhost:5173"}/verify-email?token=TEST_TOKEN`,
});

try {
    const info = await sendMail({ to, subject: `[TEST] ${mail.subject}`, html: mail.html, text: mail.text });
    console.log(`✅ Sent to ${to}`);
    console.log(`   messageId: ${info.messageId}`);
    if (info.accepted?.length) console.log(`   accepted:  ${info.accepted.join(", ")}`);
    if (info.rejected?.length) console.log(`   rejected:  ${info.rejected.join(", ")}`);
    process.exit(0);
} catch (err) {
    console.error("❌ Send failed:", err.message);
    process.exit(1);
}
