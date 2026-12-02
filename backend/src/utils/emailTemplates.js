/**
 * Transactional email bodies. Kept as plain template functions (no engine) so
 * they're easy to read and have no runtime dependencies. Each returns
 * { subject, html, text } ready to hand to sendMail().
 *
 * Inline styles only — email clients strip <style> blocks and have no CSS
 * cascade. A matching plain-text part is included for deliverability.
 */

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

export const verificationEmail = ({ name, verifyUrl }) => ({
    subject: `Verify your ${BRAND} email`,
    html: shell(
        `Welcome, ${name || "there"} 👋`,
        `<p style="color:#4a423d;font-size:15px;line-height:1.6;margin:0 0 20px">
            Confirm your email address to secure your account and unlock booking.
            This link expires in 24 hours.
         </p>
         ${button(verifyUrl, "Verify my email")}
         <p style="color:#8a817c;font-size:13px;line-height:1.6;margin:22px 0 0">
            If the button doesn't work, paste this link into your browser:<br>
            <a href="${verifyUrl}" style="color:#b4802a;word-break:break-all">${verifyUrl}</a>
         </p>`,
    ),
    text: `Welcome to ${BRAND}, ${name || "there"}!\n\nVerify your email (link expires in 24h):\n${verifyUrl}\n`,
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
