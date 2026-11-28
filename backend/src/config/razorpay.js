import Razorpay from "razorpay";

// Only instantiate when keys exist, so the app still boots without them.
// Payment endpoints return a clear 503 until the keys are set in .env.
let razorpay = null;

if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
    razorpay = new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
} else {
    console.warn("⚠️  RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET not set — payment endpoints are disabled.");
}

export default razorpay;
