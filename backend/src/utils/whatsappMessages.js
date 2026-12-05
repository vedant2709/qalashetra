/**
 * WhatsApp notification builders — each returns { template, variables } for
 * sendWhatsApp(). Business-initiated WhatsApp messages must use a Meta-APPROVED
 * template, so the variable ORDER here must match the {{1}}, {{2}}, … in the
 * template you create in the Meta WhatsApp Manager.
 *
 * Template names come from env (so you can match whatever Meta approves):
 *   WHATSAPP_TPL_ASSIGNED   default "artist_confirmed"
 *   WHATSAPP_TPL_REMINDER   default "event_reminder"
 *
 * Suggested template bodies to submit to Meta (category: UTILITY):
 *
 *   artist_confirmed  (en):
 *     "Hi {{1}}, your {{2}} with Qalashetra on {{3}} is confirmed — a vetted
 *      artist is booked. Booking ref: {{4}}."
 *
 *   event_reminder  (en):
 *     "Hi {{1}}, a reminder that your {{2}} with Qalashetra is on {{3}} at {{4}}.
 *      See you soon!"
 */
import { eventWhenOf } from "./emailTemplates.js";

const TPL_ASSIGNED = process.env.WHATSAPP_TPL_ASSIGNED || "artist_confirmed";
const TPL_REMINDER = process.env.WHATSAPP_TPL_REMINDER || "event_reminder";
const TPL_LEAD = process.env.WHATSAPP_TPL_LEAD || "new_lead";

const locationOf = (booking) => booking.location?.city || booking.location?.address || "your venue";

// {{1}} name · {{2}} occasion · {{3}} date+time · {{4}} booking ref
export const artistAssignedWhatsApp = ({ name, booking }) => ({
    template: TPL_ASSIGNED,
    variables: [name || "there", booking.occasion || "event", eventWhenOf(booking), String(booking._id)],
});

// {{1}} name · {{2}} occasion · {{3}} date+time · {{4}} location
export const eventReminderWhatsApp = ({ name, booking }) => ({
    template: TPL_REMINDER,
    variables: [name || "there", booking.occasion || "event", eventWhenOf(booking), locationOf(booking)],
});

// Internal alert TO the Qalashetra team's number(s) about a new warm lead.
// Suggested template body (category: UTILITY), name "new_lead":
//   "New {{1}} lead: {{2}} ({{3}}) for {{4}} on {{5}}. Please follow up."
// {{1}} preference · {{2}} client name · {{3}} phone · {{4}} occasion+guests · {{5}} date+time
export const adminLeadWhatsApp = ({ booking, client }) => ({
    template: TPL_LEAD,
    variables: [
        booking.contactPreference === "callback" ? "callback" : "WhatsApp",
        client?.name || "A client",
        booking.phone || client?.phone || "no number",
        `${booking.occasion || "event"} · ${booking.guestCount} guests`,
        eventWhenOf(booking),
    ],
});
