import { timeRange } from "./time";

const RUPEE = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

/**
 * Build a click-to-chat link to OUR business WhatsApp, pre-filled with the full
 * booking details. The client's own number rides along as the chat sender, so
 * the team sees who's messaging (no need to include it in the text).
 *
 * Returns null if no business number is configured (VITE_WHATSAPP_NUMBER), so
 * callers can fall back gracefully.
 */
export function bookingWhatsAppLink(booking, user) {
  const number = String(import.meta.env.VITE_WHATSAPP_NUMBER || "").replace(/\D/g, "");
  if (!number || !booking) return null;

  const tr = timeRange(booking.startTime, booking.endTime);
  const when = new Date(booking.eventDate).toLocaleDateString() + (tr ? ` · ${tr}` : "");
  const services = (booking.items || []).map((it) => it.packageLabel).join(", ");

  const lines = [
    "Hi Qalashetra! I'd like to talk about my booking 👇",
    "",
    `Name: ${user?.name || ""}`,
    `Occasion: ${booking.occasion} · ${booking.guestCount} guests`,
    `When: ${when}`,
    `Where: ${booking.location?.city || booking.location?.address || ""}`,
    `Services: ${services}`,
    `Estimated total: ${RUPEE(booking.totalPrice)}`,
    `Ref: ${booking._id}`,
  ];

  return `https://wa.me/${number}?text=${encodeURIComponent(lines.join("\n"))}`;
}
