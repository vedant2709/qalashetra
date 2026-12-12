/**
 * Transactional email bodies. Kept as plain template functions (no engine) so
 * they're easy to read and have no runtime dependencies. Each returns
 * { subject, html, text } ready to hand to sendMail().
 *
 * Inline styles only — email clients strip <style> blocks and have no CSS
 * cascade. A matching plain-text part is included for deliverability.
 */

import { termsHtml, termsText } from "./terms.js";

const BRAND = "Qalashetra";
const INR = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

// A minimal branded shell so every email looks consistent.
const shell = (title, inner) => `
<div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;background:#f6f5f4;padding:24px">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #eceae8">
    <div style="background:#1b140f;padding:20px 28px">
      <span style="color:#f6c453;font-size:20px;font-weight:700;letter-spacing:.5px">${BRAND}</span>
    </div>
    <div style="padding:28px">
      <h1 style="margin:0 0 16px;font-size:20px;color:#1b140f">${title}</h1>
      ${inner}
    </div>
    <div style="padding:16px 28px;border-top:1px solid #eceae8;color:#8a817c;font-size:12px">
      You're receiving this because you have a ${BRAND} account.
    </div>
  </div>
</div>`;

const button = (href, label) => `
  <a href="${href}" style="display:inline-block;background:#f6c453;color:#1b140f;text-decoration:none;
     font-weight:600;padding:12px 22px;border-radius:999px;font-size:15px">${label}</a>`;

export const verificationEmail = ({ name, verifyUrl, code }) => ({
    subject: `Your ${BRAND} verification code: ${code}`,
    html: shell(
        `Welcome, ${name || "there"} 👋`,
        `<p style="color:#4a423d;font-size:15px;line-height:1.6;margin:0 0 16px">
            Enter this code on the Qalashetra screen to verify your email:
         </p>
         <div style="font-size:32px;font-weight:700;letter-spacing:8px;color:#1b140f;
              background:#f6f5f4;border:1px solid #eceae8;border-radius:12px;
              text-align:center;padding:16px 0;margin:0 0 8px">${code}</div>
         <p style="color:#8a817c;font-size:13px;line-height:1.6;margin:0 0 22px">
            This code expires in 24 hours. If you didn't create an account, ignore this email.
         </p>
         <p style="color:#4a423d;font-size:14px;line-height:1.6;margin:0 0 12px">
            Prefer a link? Tap below instead:
         </p>
         ${button(verifyUrl, "Verify my email")}
         <p style="color:#8a817c;font-size:12px;line-height:1.6;margin:18px 0 0">
            Or paste this into your browser:<br>
            <a href="${verifyUrl}" style="color:#b4802a;word-break:break-all">${verifyUrl}</a>
         </p>`,
    ),
    text:
        `Welcome to ${BRAND}, ${name || "there"}!\n\n` +
        `Your verification code is: ${code}\n(enter it on the Qalashetra screen; expires in 24h)\n\n` +
        `Or verify via this link:\n${verifyUrl}\n`,
});

export const paymentConfirmationEmail = ({ name, booking }) => {
    const items = (booking.items || [])
        .map((it) => `<tr>
            <td style="padding:6px 0;color:#4a423d;font-size:14px">${it.packageLabel} × ${it.quantity}</td>
            <td style="padding:6px 0;color:#1b140f;font-size:14px;text-align:right">${INR(it.lineTotal)}</td>
        </tr>`)
        .join("");
    const eventDate = booking.eventDate
        ? new Date(booking.eventDate).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
        : "—";
    // "9:00 AM – 1:00 PM" from the stored 24h "HH:mm" strings, if present.
    const to12h = (t) => {
        if (!t) return "";
        const [h, m] = t.split(":").map(Number);
        const ap = h < 12 ? "AM" : "PM";
        return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${ap}`;
    };
    const eventTime = booking.startTime && booking.endTime ? `${to12h(booking.startTime)} – ${to12h(booking.endTime)}` : "";
    const eventWhen = eventTime ? `${eventDate}, ${eventTime}` : eventDate;

    return {
        subject: `Payment confirmed — your ${BRAND} booking is in 🎉`,
        html: shell(
            `Payment received, ${name || "there"}!`,
            `<p style="color:#4a423d;font-size:15px;line-height:1.6;margin:0 0 18px">
                We've received your payment and your booking is confirmed. Our team is
                assigning a vetted artist and will be in touch shortly.
             </p>
             <table style="width:100%;border-collapse:collapse;margin:0 0 8px">${items}
                <tr><td style="padding:12px 0 0;border-top:1px solid #eceae8;font-weight:700;color:#1b140f">Total paid</td>
                    <td style="padding:12px 0 0;border-top:1px solid #eceae8;font-weight:700;color:#1b140f;text-align:right">${INR(booking.totalPrice)}</td></tr>
             </table>
             <p style="color:#8a817c;font-size:13px;line-height:1.6;margin:18px 0 0">
                Event: <strong style="color:#4a423d">${eventWhen}</strong><br>
                Booking ref: <strong style="color:#4a423d">${booking._id}</strong>
             </p>`,
        ),
        text:
            `Payment received, ${name || "there"}!\n\n` +
            `Your ${BRAND} booking is confirmed. Total paid: ${INR(booking.totalPrice)}.\n` +
            `Event: ${eventWhen}\nBooking ref: ${booking._id}\n`,
    };
};

// Shared "Day, time" string for a booking.
export const eventWhenOf = (booking) => {
    const date = booking.eventDate
        ? new Date(booking.eventDate).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
        : "—";
    const to12h = (t) => {
        if (!t) return "";
        const [h, m] = t.split(":").map(Number);
        return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
    };
    const time = booking.startTime && booking.endTime ? `${to12h(booking.startTime)} – ${to12h(booking.endTime)}` : "";
    return time ? `${date}, ${time}` : date;
};

const row = (label, value, strong = false) => {
    const weight = strong ? "font-weight:700;" : "";
    const border = strong ? "border-top:1px solid #eceae8;padding-top:12px;" : "";
    return `<tr>
        <td style="padding:6px 0;${border}${weight}color:#4a423d;font-size:14px">${label}</td>
        <td style="padding:6px 0;${border}${weight}color:#1b140f;font-size:14px;text-align:right">${value}</td>
    </tr>`;
};

// Advance (40%) received — booking confirmed, balance due after the event.
export const advancePaymentEmail = ({ name, booking }) => ({
    subject: `Advance received — your ${BRAND} booking is confirmed 🎉`,
    html: shell(
        `Advance received, ${name || "there"}!`,
        `<p style="color:#4a423d;font-size:15px;line-height:1.6;margin:0 0 18px">
            Your booking is confirmed — we're assigning a vetted artist. The remaining
            balance is payable after your event.
         </p>
         <table style="width:100%;border-collapse:collapse;margin:0 0 8px">
            ${row("Booking total", INR(booking.totalPrice))}
            ${row("Advance paid", INR(booking.advanceAmount), true)}
            ${row("Balance due after event", INR(booking.balanceAmount))}
         </table>
         <p style="color:#8a817c;font-size:13px;line-height:1.6;margin:18px 0 0">
            Event: <strong style="color:#4a423d">${eventWhenOf(booking)}</strong><br>
            Booking ref: <strong style="color:#4a423d">${booking._id}</strong>
         </p>
         ${termsHtml()}`,
    ),
    text:
        `Advance received, ${name || "there"}!\n\n` +
        `Your ${BRAND} booking is confirmed.\n` +
        `Total: ${INR(booking.totalPrice)} · Advance paid: ${INR(booking.advanceAmount)} · ` +
        `Balance due after event: ${INR(booking.balanceAmount)}.\n` +
        `Event: ${eventWhenOf(booking)}\nBooking ref: ${booking._id}\n\n` +
        termsText(),
});

// Balance (60%) collected — payment complete.
export const balancePaidEmail = ({ name, booking }) => ({
    subject: `Payment complete — thank you from ${BRAND} 🙏`,
    html: shell(
        `All settled, ${name || "there"}!`,
        `<p style="color:#4a423d;font-size:15px;line-height:1.6;margin:0 0 18px">
            We've received your balance payment — your booking is fully paid. We hope
            your event was wonderful!
         </p>
         <table style="width:100%;border-collapse:collapse;margin:0 0 8px">
            ${row("Advance paid", INR(booking.advanceAmount))}
            ${row("Balance paid", INR(booking.balanceAmount))}
            ${row("Total paid", INR(booking.totalPrice), true)}
         </table>
         <p style="color:#8a817c;font-size:13px;line-height:1.6;margin:18px 0 0">
            Booking ref: <strong style="color:#4a423d">${booking._id}</strong>
         </p>`,
    ),
    text:
        `All settled, ${name || "there"}!\n\n` +
        `Your ${BRAND} booking is fully paid. Total: ${INR(booking.totalPrice)}.\n` +
        `Booking ref: ${booking._id}\n`,
});

const locationOf = (booking) => booking.location?.city || booking.location?.address || "";

// Sent when the admin assigns a (vetted) artist to a paid booking.
export const artistAssignedEmail = ({ name, booking }) => ({
    subject: `Your artist is confirmed — ${BRAND} 🎨`,
    html: shell(
        `You're all set, ${name || "there"}!`,
        `<p style="color:#4a423d;font-size:15px;line-height:1.6;margin:0 0 18px">
            Good news — we've confirmed a vetted artist for your ${booking.occasion || "event"}. They're
            booked and ready, backed by our arrival guarantee.
         </p>
         <p style="color:#8a817c;font-size:13px;line-height:1.6;margin:0">
            Event: <strong style="color:#4a423d">${eventWhenOf(booking)}</strong><br>
            ${locationOf(booking) ? `Location: <strong style="color:#4a423d">${locationOf(booking)}</strong><br>` : ""}
            Booking ref: <strong style="color:#4a423d">${booking._id}</strong>
         </p>`,
    ),
    text:
        `You're all set, ${name || "there"}!\n\n` +
        `We've confirmed a vetted artist for your ${booking.occasion || "event"}.\n` +
        `Event: ${eventWhenOf(booking)}\nBooking ref: ${booking._id}\n`,
});

// Sent ~1 day before the event (via scripts/sendReminders.mjs).
export const eventReminderEmail = ({ name, booking }) => {
    const balanceNote =
        booking.paymentStatus === "advance_paid" && booking.balanceAmount > 0
            ? `<p style="color:#4a423d;font-size:14px;line-height:1.6;margin:14px 0 0">
                 A balance of <strong>${INR(booking.balanceAmount)}</strong> is payable after your event.
               </p>`
            : "";
    return {
        subject: `Reminder: your ${BRAND} event is coming up 🎉`,
        html: shell(
            `See you soon, ${name || "there"}!`,
            `<p style="color:#4a423d;font-size:15px;line-height:1.6;margin:0 0 18px">
                Just a quick reminder about your upcoming ${booking.occasion || "event"} with ${BRAND}.
             </p>
             <p style="color:#8a817c;font-size:13px;line-height:1.6;margin:0">
                Event: <strong style="color:#4a423d">${eventWhenOf(booking)}</strong><br>
                ${locationOf(booking) ? `Location: <strong style="color:#4a423d">${locationOf(booking)}</strong><br>` : ""}
                Booking ref: <strong style="color:#4a423d">${booking._id}</strong>
             </p>
             ${balanceNote}`,
        ),
        text:
            `See you soon, ${name || "there"}!\n\n` +
            `Reminder — your ${booking.occasion || "event"} is on ${eventWhenOf(booking)}` +
            `${locationOf(booking) ? ` at ${locationOf(booking)}` : ""}.\n` +
            (booking.paymentStatus === "advance_paid" && booking.balanceAmount > 0
                ? `Balance payable after the event: ${INR(booking.balanceAmount)}.\n`
                : "") +
            `Booking ref: ${booking._id}\n`,
    };
};

// Internal alert to the Qalashetra team about a new warm lead (callback / WhatsApp
// request) so someone follows up and calls the client.
export const adminLeadEmail = ({ booking, client }) => {
    const phone = booking.phone || client?.phone || "—";
    const action = booking.contactPreference === "callback" ? "requested a CALLBACK" : "wants to talk on WhatsApp";
    const services = (booking.items || []).map((it) => it.packageLabel).join(", ");
    return {
        subject: `New ${booking.contactPreference} lead — ${client?.name || "Client"} · ${phone}`,
        html: shell(
            `New ${booking.contactPreference} lead 🔔`,
            `<p style="color:#4a423d;font-size:15px;line-height:1.6;margin:0 0 16px">
                <strong>${client?.name || "A client"}</strong> ${action}. Please reach out.
             </p>
             <table style="width:100%;border-collapse:collapse;margin:0 0 8px">
                ${row("Name", client?.name || "—")}
                ${row("Phone", phone, true)}
                ${row("Email", client?.email || "—")}
                ${row("Occasion", `${booking.occasion} · ${booking.guestCount} guests`)}
                ${row("When", eventWhenOf(booking))}
                ${row("Where", booking.location?.city || booking.location?.address || "—")}
                ${row("Services", services || "—")}
                ${row("Est. total", INR(booking.totalPrice))}
             </table>
             <p style="color:#8a817c;font-size:13px;line-height:1.6;margin:14px 0 0">
                Follow up in the admin Leads tab. Ref: ${booking._id}
             </p>`,
        ),
        text:
            `New ${booking.contactPreference} lead!\n\n` +
            `${client?.name || "A client"} ${action}.\n` +
            `Phone: ${phone}\nEmail: ${client?.email || "—"}\n` +
            `${booking.occasion} · ${booking.guestCount} guests · ${eventWhenOf(booking)}\n` +
            `Services: ${services}\nEst. total: ${INR(booking.totalPrice)}\nRef: ${booking._id}\n`,
    };
};
