/**
 * Qalashetra booking Terms & Conditions — the server-side source of truth, kept
 * in sync with the frontend TermsModal. Included in the payment confirmation
 * email so the client has a record of exactly what they accepted at checkout.
 */
export const TERMS_SECTIONS = [
    {
        title: "Booking & Payment",
        points: [
            "Bookings are confirmed only after receipt of the advance payment.",
            "Activity, date, venue, duration and fees must be mutually agreed upon before confirmation.",
            "Any additional requirements or services may incur extra charges.",
        ],
    },
    {
        title: "Cancellation & Refund Policy",
        points: [
            "Cancellation 7 days or more before the event: 50% refund of the total booking amount.",
            "Cancellation within 7 days of the event: No refund.",
            "Cancellation requests must be communicated through WhatsApp or email.",
            "Non-refundable travel or accommodation expenses already incurred will be borne by the client.",
        ],
    },
    {
        title: "Event Timings",
        points: [
            "Artists will arrive 30–60 minutes before the event for setup and preparation.",
            "Working hours will be as agreed at the time of booking.",
            "A 15–20 minute buffer will be provided after the scheduled working hours, after which the service will officially conclude.",
        ],
    },
    {
        title: "Overtime Charges",
        points: [
            "Additional working hours will be charged at ₹2,000 per hour.",
            "Any started additional hour will be charged in full.",
            "Overtime is subject to artist availability and must be approved and paid for before continuation.",
            "Extensions can be arranged for up to two additional hours.",
        ],
    },
    {
        title: "Travel & Accommodation",
        points: [
            "Qalashetra is based in Vadodara, Gujarat.",
            "For events outside Vadodara city, all travel, food and accommodation expenses for the artist and accompanying assistant (if applicable) must be arranged and paid for by the client.",
        ],
    },
    {
        title: "Venue Arrangements",
        points: [
            "The client must provide adequate working space, tables, chairs, lighting and electricity wherever required.",
            "Delays caused by the venue or event arrangements will not automatically extend working hours.",
        ],
    },
    {
        title: "Activity-Specific Conditions",
        points: [
            "The number of caricatures depends on event duration, guest flow and the agreed format. Completion for every guest is not guaranteed.",
            "Doodle Station materials and activity requirements will be confirmed before booking.",
            "Customisation or additional materials requested beyond the agreed package may involve extra charges.",
        ],
    },
    {
        title: "Rescheduling",
        points: [
            "Date, venue or timing changes must be communicated in advance.",
            "Rescheduling is subject to artist availability and mutual agreement.",
            "Additional expenses arising from rescheduling will be borne by the client.",
        ],
    },
    {
        title: "Unforeseen Circumstances",
        points: [
            "In case of emergencies, severe weather, transportation disruptions or other unavoidable circumstances, both parties will mutually discuss an alternative arrangement or appropriate refund.",
            "Qalashetra reserves the right to discontinue activities if the working environment becomes unsafe or inappropriate.",
        ],
    },
    {
        title: "Artwork & Media Rights",
        points: ["Qalashetra may use event photographs and videos for promotional purposes, subject to appropriate consent."],
    },
    {
        title: "General Conditions",
        points: [
            "The client is responsible for guest coordination and ensuring a safe working environment.",
            "Any damage to Qalashetra's equipment caused by guests or venue conditions will be the client's responsibility.",
            "All additional charges and outstanding payments must be cleared within the mutually agreed timeline.",
        ],
    },
];

// HTML block (inline styles — email-client safe) for appending to a confirmation.
export const termsHtml = () => {
    const rows = TERMS_SECTIONS.map(
        (s, i) =>
            `<tr><td style="padding:12px 0 2px;font-size:14px;font-weight:700;color:#1b140f">${i + 1}. ${s.title}</td></tr>` +
            s.points
                .map((p) => `<tr><td style="padding:2px 0;color:#4a423d;font-size:13px;line-height:1.55">&bull; ${p}</td></tr>`)
                .join("")
    ).join("");
    return `<div style="margin-top:24px;border-top:1px solid #eceae8;padding-top:18px">
        <h2 style="margin:0 0 4px;font-size:16px;color:#1b140f">Terms &amp; Conditions</h2>
        <p style="color:#8a817c;font-size:12px;line-height:1.5;margin:0 0 6px">
            You accepted these at checkout — here's a copy for your records.
        </p>
        <table style="width:100%;border-collapse:collapse">${rows}</table>
    </div>`;
};

// Plain-text version for the text part of the email.
export const termsText = () =>
    "TERMS & CONDITIONS (accepted at checkout)\n\n" +
    TERMS_SECTIONS.map(
        (s, i) => `${i + 1}. ${s.title}\n` + s.points.map((p) => `  - ${p}`).join("\n")
    ).join("\n\n") +
    "\n";
