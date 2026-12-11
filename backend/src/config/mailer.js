import { Resend } from "resend";
import EmailLog from "../models/EmailLog.js";

/**
 * Transactional email via Resend's HTTP API.
 *
 * Chosen over SMTP because it has no "authorized IP" restriction — it works
 * from Render / any cloud host the moment the sending domain is verified (no
 * egress-IP allowlisting). Follows the project's "only wire up when keys exist"
 * pattern: without RESEND_API_KEY we log a warning at boot and sendMail() throws
 * a clear 503-style error instead of crashing the app.
 *
 *   RESEND_API_KEY   from resend.com → API Keys
 *   EMAIL_FROM       e.g. "Qalashetra <no-reply@playarena.work>" (verified domain)
 */
const apiKey = process.env.RESEND_API_KEY;

let resend = null;

if (apiKey) {
    resend = new Resend(apiKey);
    console.log("📧 Resend email configured");
} else {
    console.warn("⚠️  RESEND_API_KEY not set — email sending is disabled.");
}

export const isMailConfigured = () => resend !== null;

/**
 * Send one transactional email. Throws (statusCode 503) if Resend isn't
 * configured, or (statusCode 502) if Resend rejects the send — so callers can
 * decide whether that's fatal (resend) or best-effort (registration).
 */
export const sendMail = async ({ to, subject, html, text, category = "other" }) => {
    if (!resend) {
        const err = new Error("Email service is not configured");
        err.statusCode = 503;
        throw err;
    }
    const from = process.env.EMAIL_FROM || "Qalashetra <no-reply@playarena.work>";

    // The SDK resolves with { data, error } instead of throwing on API errors.
    const { data, error } = await resend.emails.send({ from, to, subject, html, text });
    if (error) {
        const err = new Error(error.message || "Failed to send email");
        err.statusCode = 502;
        throw err;
    }

    // Best-effort usage log — never fail the send on it.
    try {
        await EmailLog.create({ category, to, subject });
    } catch (logErr) {
        console.error("📊 Email log failed:", logErr.message);
    }
    return data; // { id: "..." }
};

export default resend;
