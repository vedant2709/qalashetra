import nodemailer from "nodemailer";

/**
 * Production email transport (SMTP via Nodemailer).
 *
 * Configured entirely from env so the same code works with Gmail, SES,
 * Mailtrap, Postmark SMTP, etc. Follows the project's "only wire up when keys
 * exist" pattern (same as Razorpay/Cloudinary): if SMTP isn't configured we log
 * a warning at boot and sendMail() throws a clear 503-style error, instead of
 * crashing the whole app.
 *
 *   SMTP_HOST      e.g. smtp.gmail.com
 *   SMTP_PORT      587 (STARTTLS) or 465 (implicit TLS)
 *   SMTP_SECURE    "true" for port 465, otherwise "false"
 *   SMTP_USER      SMTP username
 *   SMTP_PASS      SMTP password / app password
 *   EMAIL_FROM     e.g. "Qalashetra <no-reply@qalashetra.com>"
 */
const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SECURE } = process.env;

let transporter = null;

if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
    transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: Number(SMTP_PORT) || 587,
        secure: SMTP_SECURE === "true", // true => port 465; false => STARTTLS on 587
        auth: { user: SMTP_USER, pass: SMTP_PASS },
    });

    // Non-blocking boot check so misconfiguration surfaces early in the logs.
    transporter.verify().then(
        () => console.log("📧 SMTP transport ready"),
        (err) => console.error("⚠️  SMTP verify failed:", err.message),
    );
} else {
    console.warn("⚠️  SMTP_HOST / SMTP_USER / SMTP_PASS not set — email sending is disabled.");
}

export const isMailConfigured = () => transporter !== null;

/**
 * Send one transactional email. Throws (statusCode 503) if SMTP isn't
 * configured so callers can decide whether that's fatal (resend) or
 * best-effort (registration).
 */
export const sendMail = async ({ to, subject, html, text }) => {
    if (!transporter) {
        const err = new Error("Email service is not configured");
        err.statusCode = 503;
        throw err;
    }
    const from = process.env.EMAIL_FROM || "Qalashetra <no-reply@qalashetra.com>";
    return transporter.sendMail({ from, to, subject, html, text });
};

export default transporter;
