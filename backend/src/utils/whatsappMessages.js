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
