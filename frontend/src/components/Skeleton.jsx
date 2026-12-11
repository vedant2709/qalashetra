// Shimmer placeholders — far nicer than a "Loading…" string on mobile.
export function Skeleton({ className = "" }) {
  return <div className={`skeleton ${className}`} />;
}

// A booking-card shaped placeholder (used on My Bookings / Checkout while loading).
export function BookingCardSkeleton() {
  return (
    <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 space-y-3">
      <div className="flex items-center justify-between">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-6 w-24 !rounded-full" />
      </div>
      <Skeleton className="h-4 w-56" />
      <div className="flex gap-2">
        <Skeleton className="h-6 w-24 !rounded-full" />
        <Skeleton className="h-6 w-20 !rounded-full" />
      </div>
      <Skeleton className="h-14 w-full" />
    </div>
  );
}
