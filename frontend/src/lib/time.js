// Format a "HH:mm" (24h) string as a friendly "h:mm AM/PM". Returns "" if empty.
export const to12h = (t) => {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return "";
  const ap = h < 12 ? "AM" : "PM";
  const hh = ((h + 11) % 12) + 1; // 0→12, 13→1, etc.
  return `${hh}:${String(m).padStart(2, "0")} ${ap}`;
};

// "2:00 PM – 6:00 PM", or "" if either end is missing (e.g. older bookings).
export const timeRange = (start, end) => (start && end ? `${to12h(start)} – ${to12h(end)}` : "");

const IST_OFFSET_MIN = 330; // India is UTC+5:30

// Absolute epoch-ms for a wall-clock "HH:mm" on `eventDate`, read in IST — so the
// Start/End windows line up with the client's local times no matter where the
// artist's device is. Mirrors the server's eventInstant(). Null if inputs missing.
export const eventInstantMs = (eventDate, hhmm) => {
  if (!eventDate || !hhmm) return null;
  const [h, m] = String(hhmm).split(":").map(Number);
  const d = new Date(eventDate);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), h, m) - IST_OFFSET_MIN * 60000;
};

// Format a stored instant (ISO string / Date) as an IST clock time, e.g. "2:05 PM".
export const clockIST = (iso) =>
  iso ? new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "";
