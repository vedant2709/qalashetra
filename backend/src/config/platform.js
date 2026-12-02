// Platform economics. The artist's payout for a gig is their equal share of the
// booking total, minus this commission. Kept here so "transparent earnings" has
// a single source of truth.
export const PLATFORM_COMMISSION_RATE = 0.15; // platform keeps 15%, artist keeps 85%

// A one-time welcome discount for a client's FIRST ever paid booking. Auto-applied
// at booking creation (no code needed) and consumed only once that booking is paid,
// after which the client's email never qualifies again. Separate from promo codes,
// so a code can still stack on top of it.
export const FIRST_BOOKING_DISCOUNT_PERCENT = 10;
