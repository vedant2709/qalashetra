import { useAuth } from "../auth/AuthContext";
import VerifyBanner from "./VerifyBanner";

/**
 * Marketing-page wrapper for VerifyBanner. The marketing pages (Landing,
 * Services, ServiceDetails) don't use Layout, so the verify nudge wouldn't show
 * there. This renders the banner in a centered container for a logged-in,
 * unverified client — and nothing at all otherwise (no stray spacing).
 */
export default function VerifyNudge() {
  const { user } = useAuth();
  if (!user || user.emailVerified || user.role !== "client") return null;
  return (
    <div className="max-w-7xl mx-auto px-margin md:px-margin-lg pt-4">
      <VerifyBanner />
    </div>
  );
}
