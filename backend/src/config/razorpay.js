import Razorpay from "razorpay";

/**
 * Razorpay config with a clean test/live toggle.
 *
 * Set RAZORPAY_MODE=live for real money; anything else (or unset) → test mode.
 * Keep BOTH key sets in env so you never hand-swap values (and never risk a live
 * key running in a test session):
 *   RAZORPAY_TEST_KEY_ID / RAZORPAY_TEST_KEY_SECRET / RAZORPAY_TEST_WEBHOOK_SECRET
 *   RAZORPAY_LIVE_KEY_ID / RAZORPAY_LIVE_KEY_SECRET / RAZORPAY_LIVE_WEBHOOK_SECRET
 *
 * Backwards-compatible: if the per-mode vars are absent, falls back to the old
 * RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET / RAZORPAY_WEBHOOK_SECRET.
 */
const isLive = (process.env.RAZORPAY_MODE || "test").toLowerCase() === "live";
export const RAZORPAY_MODE = isLive ? "live" : "test";

const pick = (liveVar, testVar, legacyVar) =>
    (isLive ? process.env[liveVar] : process.env[testVar]) || process.env[legacyVar] || "";

export const RAZORPAY_KEY_ID = pick("RAZORPAY_LIVE_KEY_ID", "RAZORPAY_TEST_KEY_ID", "RAZORPAY_KEY_ID");
export const RAZORPAY_KEY_SECRET = pick("RAZORPAY_LIVE_KEY_SECRET", "RAZORPAY_TEST_KEY_SECRET", "RAZORPAY_KEY_SECRET");
export const RAZORPAY_WEBHOOK_SECRET = pick("RAZORPAY_LIVE_WEBHOOK_SECRET", "RAZORPAY_TEST_WEBHOOK_SECRET", "RAZORPAY_WEBHOOK_SECRET");

// Only instantiate when keys exist, so the app still boots without them.
// Payment endpoints return a clear 503 until the keys are set.
let razorpay = null;

if (RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET) {
    razorpay = new Razorpay({ key_id: RAZORPAY_KEY_ID, key_secret: RAZORPAY_KEY_SECRET });

    // Loud guard against a mode/key mismatch — the #1 way to accidentally charge
    // (or fail to charge) real money. Live key ids start with "rzp_live_".
    const keyLooksLive = RAZORPAY_KEY_ID.startsWith("rzp_live_");
    if (isLive && !keyLooksLive) {
        console.warn("⚠️  RAZORPAY_MODE=live but the configured key is NOT an rzp_live_ key.");
    } else if (!isLive && keyLooksLive) {
        console.warn("🚨 RAZORPAY_MODE=test but a LIVE key (rzp_live_) is configured — real money could move!");
    }
    console.log(`💳 Razorpay configured in ${RAZORPAY_MODE.toUpperCase()} mode (${RAZORPAY_KEY_ID.slice(0, 12)}…)`);
} else {
    console.warn("⚠️  Razorpay keys not set — payment endpoints are disabled.");
}

export default razorpay;
