import crypto from "crypto";
import mongoose from "mongoose";
import razorpay from "../../config/razorpay.js";
import Booking from "../../models/Booking.js";
import User from "../../models/User.js";
import { sendMail } from "../../config/mailer.js";
import { paymentConfirmationEmail } from "../../utils/emailTemplates.js";

const httpError = (message, statusCode) => {
    const e = new Error(message);
    e.statusCode = statusCode;
    return e;
};

// Flip a booking requested → paid exactly once, and email the client on the
// transition. Returns true only when THIS call did the flip, so callers (the
// browser /verify AND the Razorpay webhook) never double-send the email.
const markBookingPaid = async (booking, paymentId) => {
    if (booking.status !== "requested") return false; // already paid/handled

    booking.status = "paid";
    booking.payment.paymentId = paymentId;
    booking.payment.paidAt = new Date();
    await booking.save();

    // If this paid booking carried the one-time welcome discount, consume it now
    // so this client's email never qualifies again. Conditional update keeps it
    // idempotent across the browser /verify + webhook double-confirmation.
    if (booking.firstBookingDiscount > 0) {
        await User.updateOne(
            { _id: booking.client, firstBookingDiscountUsed: { $ne: true } },
            { $set: { firstBookingDiscountUsed: true } }
        );
    }

    // Confirmation email is best-effort — never fail the payment flow on it.
    try {
        await booking.populate("client", "name email");
        const mail = paymentConfirmationEmail({ name: booking.client?.name, booking });
        if (booking.client?.email) await sendMail({ to: booking.client.email, ...mail });
    } catch (err) {
        console.error("✉️  Payment confirmation email failed:", err.message);
    }
    return true;
};

// Load a booking and confirm it belongs to this user
const loadOwnedBooking = async (bookingId, user) => {
    if (!mongoose.isValidObjectId(bookingId)) throw httpError("Booking not found", 404);
    const booking = await Booking.findById(bookingId);
    if (!booking) throw httpError("Booking not found", 404);
    if (booking.client.toString() !== user._id.toString()) {
        throw httpError("Not authorized for this booking", 403);
    }
    return booking;
};

export const createOrder = async (bookingId, user) => {
    const booking = await loadOwnedBooking(bookingId, user);

    // Only an unpaid (requested) booking can start a payment
    if (booking.status !== "requested") {
        throw httpError(`Booking is already ${booking.status}`, 409);
    }
    if (!razorpay) throw httpError("Payments are not configured", 503);

    // Amount comes from the SERVER's booking total, never the client — in paise
    const order = await razorpay.orders.create({
        amount: Math.round(booking.totalPrice * 100),
        currency: "INR",
        receipt: `booking_${booking._id}`,
        notes: { bookingId: booking._id.toString() },
    });

    booking.payment = { ...booking.payment?.toObject?.(), orderId: order.id };
    await booking.save();

    return {
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        keyId: process.env.RAZORPAY_KEY_ID, // public key — safe to send to the browser
        bookingId: booking._id,
    };
};

export const verifyPayment = async (data, user) => {
    const { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = data;
    const booking = await loadOwnedBooking(bookingId, user);

    // The order must be the one we created for THIS booking
    if (booking.payment?.orderId !== razorpay_order_id) {
        throw httpError("Order does not match this booking", 400);
    }

    // Verify Razorpay's signature: HMAC_SHA256(order_id|payment_id, key_secret)
    const expected = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || "")
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest("hex");

    if (expected !== razorpay_signature) {
        throw httpError("Payment verification failed", 400);
    }

    // Idempotent: flip requested → paid (and email) at most once.
    await markBookingPaid(booking, razorpay_payment_id);
    return booking;
};

/**
 * Razorpay webhook — the AUTHORITATIVE confirmation. The browser's /verify call
 * can be lost (user closes the tab, network drops) after money is actually
 * captured; Razorpay retries this webhook until we 2xx, so the booking still
 * flips to paid. Mounted on the raw body (see app.js) so we can verify the
 * signature over the exact bytes Razorpay signed.
 *
 * @param {Buffer} rawBody  the untouched request body
 * @param {string} signature  the X-Razorpay-Signature header
 */
export const handleWebhook = async (rawBody, signature) => {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) throw httpError("Webhook not configured", 503);

    const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
    // Constant-time compare to avoid leaking the signature via timing.
    const ok =
        expected.length === (signature || "").length &&
        crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature || ""));
    if (!ok) throw httpError("Invalid webhook signature", 400);

    const event = JSON.parse(rawBody.toString("utf8"));

    // We care about the money actually being captured.
    if (event.event === "payment.captured" || event.event === "order.paid") {
        const payment = event.payload?.payment?.entity;
        const orderId = payment?.order_id || event.payload?.order?.entity?.id;
        if (orderId) {
            const booking = await Booking.findOne({ "payment.orderId": orderId });
            if (booking) await markBookingPaid(booking, payment?.id);
        }
    }

    // Always ack other events so Razorpay stops retrying them.
    return { received: true };
};
