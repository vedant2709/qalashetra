import { useEffect, useRef } from "react";

// Qalashetra booking Terms & Conditions. Single source of truth — reused by the
// checkout gate and anywhere else the terms need to be shown.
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

export default function TermsModal({ open, onClose }) {
  const bodyRef = useRef(null);

  // Close on Escape, lock background scroll, and always open scrolled to the top.
  useEffect(() => {
    if (!open) return;
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-primary/40 backdrop-blur-sm px-0 sm:px-margin"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Terms and Conditions"
    >
      <div
        className="w-full sm:max-w-2xl max-h-[88vh] bg-surface-container-lowest rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-outline-variant/40 shrink-0">
          <h2 className="font-headline-sm text-headline-sm text-primary">Terms &amp; Conditions</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full grid place-items-center text-on-surface-variant hover:bg-surface-container hover:text-primary transition"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {/* Body */}
        <div ref={bodyRef} className="overflow-y-auto px-6 py-5 space-y-5">
          {TERMS_SECTIONS.map((s, i) => (
            <section key={s.title}>
              <h3 className="font-label-lg text-label-lg text-primary mb-2">
                {i + 1}. {s.title}
              </h3>
              <ul className="space-y-1.5">
                {s.points.map((p, j) => (
                  <li key={j} className="flex gap-2 text-body-sm text-on-surface-variant leading-relaxed">
                    <span className="text-secondary mt-1.5 shrink-0 w-1 h-1 rounded-full bg-secondary" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <p className="text-body-sm text-on-surface pt-1">
            Thank you for choosing Qalashetra! Let's make your celebration a little more creative. ❤️
          </p>
        </div>

        {/* Footer */}
        <div className="px-6 pt-4 pb-6 border-t border-outline-variant/40 shrink-0 safe-bottom">
          <button onClick={onClose} className="btn-primary w-full">
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
