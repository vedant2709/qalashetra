// Platform economics. The artist's payout for a gig is their equal share of the
// booking total, minus this commission. Kept here so "transparent earnings" has
// a single source of truth.
export const PLATFORM_COMMISSION_RATE = 0.15; // platform keeps 15%, artist keeps 85%

// A one-time welcome discount for a client's FIRST ever paid booking. Auto-applied
// at booking creation (no code needed) and consumed only once that booking is paid,
// after which the client's email never qualifies again. Separate from promo codes,
// so a code can still stack on top of it.
export const FIRST_BOOKING_DISCOUNT_PERCENT = 10;

// Artist check-in/out grace. The Start button opens this many minutes BEFORE the
// client's start time; ending more than this many minutes AFTER the client's end
// time is counted as billable overtime. Clients enter wall-clock times in IST.
export const CHECKIN_GRACE_MINUTES = 15;
export const IST_OFFSET_MINUTES = 330; // India is UTC+5:30, no DST

// Two-stage payment: clients pay this share up front to confirm the booking; the
// rest is collected after the event completes. The advance is non-refundable.
export const ADVANCE_PERCENT = 40;
