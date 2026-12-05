/**
 * Transactional WhatsApp via the Meta (WhatsApp) Cloud API.
 *
 * Follows the project's "only wire up when keys exist" pattern: without the
 * credentials we log a warning at boot and sendWhatsApp() throws a clear error,
 * so callers can treat it as best-effort (notifications) and skip silently.
 *
 *   WHATSAPP_TOKEN        permanent access token (Meta → System User token)
 *   WHATSAPP_PHONE_ID     the Phone Number ID of your WhatsApp Business number
 *   WHATSAPP_API_VERSION  Graph API version (default "v22.0")
 *   WHATSAPP_DEFAULT_CC   country code to prepend to 10-digit numbers (default "91")
 *
 * Business-initiated messages MUST use a Meta-APPROVED template. See
 * utils/whatsappMessages.js for the exact template bodies to create.
 */
const token = process.env.WHATSAPP_TOKEN;
const phoneId = process.env.WHATSAPP_PHONE_ID;
const apiVersion = process.env.WHATSAPP_API_VERSION || "v22.0";
const defaultCc = process.env.WHATSAPP_DEFAULT_CC || "91";

const enabled = Boolean(token && phoneId);

if (enabled) {
    console.log("💬 WhatsApp (Meta Cloud API) configured");
} else {
    console.warn("⚠️  WHATSAPP_TOKEN / WHATSAPP_PHONE_ID not set — WhatsApp sending is disabled.");
}

export const isWhatsAppConfigured = () => enabled;

// Normalise to the digits-with-country-code form Meta expects (e.g. 919876543210).
// A bare 10-digit Indian number gets the default country code prepended.
const normalisePhone = (raw) => {
    const digits = String(raw || "").replace(/\D/g, "");
    if (!digits) return "";
    return digits.length === 10 ? `${defaultCc}${digits}` : digits;
};

/**
 * Send one template WhatsApp message.
 *   to         recipient phone (any format; normalised to E.164 digits)
 *   template   approved template name (e.g. "artist_confirmed")
 *   variables  ordered body params for the template's {{1}}, {{2}}, …
 *   languageCode  template language (default "en")
 *
 * Throws (503) if not configured, (502) if Meta rejects — best-effort callers
 * wrap in try/catch, same as sendMail().
 */
export const sendWhatsApp = async ({ to, template, variables = [], languageCode = "en" }) => {
    if (!enabled) {
        const err = new Error("WhatsApp service is not configured");
        err.statusCode = 503;
        throw err;
    }
    const phone = normalisePhone(to);
    if (!phone) {
        const err = new Error("No valid recipient phone number");
        err.statusCode = 400;
        throw err;
    }

    const components = variables.length
        ? [{ type: "body", parameters: variables.map((text) => ({ type: "text", text: String(text) })) }]
        : [];

    const res = await fetch(`https://graph.facebook.com/${apiVersion}/${phoneId}/messages`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
            messaging_product: "whatsapp",
            to: phone,
            type: "template",
            template: { name: template, language: { code: languageCode }, components },
        }),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
        const err = new Error(data?.error?.message || `WhatsApp send failed (${res.status})`);
        err.statusCode = 502;
        throw err;
    }
    return data; // { messages: [{ id }], ... }
};
