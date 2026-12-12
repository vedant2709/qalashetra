import crypto from "crypto";
import mongoose from "mongoose";
import razorpay, { RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET } from "../../config/razorpay.js";
import Booking from "../../models/Booking.js";
import User from "../../models/User.js";
import { ADVANCE_PERCENT } from "../../config/platform.js";
import { sendMail } from "../../config/mailer.js";
import { advancePaymentEmail, balancePaidEmail } from "../../utils/emailTemplates.js";

const httpError = (message, statusCode) => {
    const e = new Error(message);
    e.statusCode = statusCode;
    return e;
};

// Split a payable total into the up-front advance and the post-event balance.
const splitTotal = (totalPrice) => {
    const advanceAmount = Math.round((totalPrice * ADVANCE_PERCENT) / 100);
    return { advanceAmount, balanceAmount: totalPrice - advanceAmount };
};

// Best-effort transactional email — never fail the payment flow on it.
const emailSafe = async (booking, build, category) => {
    try {
        await booking.populate("client", "name email");
        const mail = build({ name: booking.client?.name, booking });
        if (booking.client?.email) await sendMail({ to: booking.client.email, ...mail, category });
    } catch (err) {
        console.error("✉️  Payment email failed:", err.message);
    }
};

/**
 * Advance received → confirm the booking (requested → paid, paymentStatus
 * advance_paid). Idempotent: runs the side effects at most once, so the browser
 * /verify AND the webhook can both call it safely. Returns true only on the flip.
 */
const markAdvancePaid = async (booking, paymentId) => {
    if (booking.paymentStatus === "advance_paid" || booking.paymentStatus === "fully_paid") return false;

    booking.paymentStatus = "advance_paid";
    if (booking.status === "requested") booking.status = "paid";
    booking.payment.advance = { ...booking.payment?.advance, paymentId, paidAt: new Date() };
    await booking.save();

    // Consume the one-time welcome discount now that the booking is confirmed.
    if (booking.firstBookingDiscount > 0) {
        await User.updateOne(
            { _id: booking.client, firstBookingDiscountUsed: { $ne: true } },
            { $set: { firstBookingDiscountUsed: true } }
        );
    }

    await emailSafe(booking, advancePaymentEmail, "advance_paid");
    return true;
};

/**
 * Balance collected (online or cash) → paymentStatus fully_paid. Fulfillment
 * status is untouched (the event is already completed). Idempotent.
 */
const markBalancePaid = async (booking, paymentId, method = "online") => {
    if (booking.paymentStatus === "fully_paid") return false;

    booking.paymentStatus = "fully_paid";
    booking.payment.balance = { ...booking.payment?.balance, paymentId, paidAt: new Date(), method };
    await booking.save();

    await emailSafe(booking, balancePaidEmail, "fully_paid");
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

/**
 * Create a Razorpay order for the given stage:
 *   advance → 40% up front, allowed only on an unpaid "requested" booking.
 *   balance → the remaining 60%, allowed only after the event is completed.
 * Amounts always come from the server, never the client.
 */
export const createOrder = async (bookingId, user, phase = "advance") => {
    const booking = await loadOwnedBooking(bookingId, user);
    if (!razorpay) throw httpError("Payments are not configured", 503);

    let amount;
    if (phase === "advance") {
        if (booking.status !== "requested" || booking.paymentStatus !== "unpaid") {
            throw httpError("Advance has already been paid for this booking", 409);
        }
        const { advanceAmount, balanceAmount } = splitTotal(booking.totalPrice);
        booking.advanceAmount = advanceAmount;
        booking.balanceAmount = balanceAmount;
        amount = advanceAmount;
    } else {
        if (booking.status !== "completed" || booking.paymentStatus !== "advance_paid") {
            throw httpError("Balance can only be paid once the event is completed", 409);
        }
        if (!(booking.balanceAmount > 0)) throw httpError("No balance is due on this booking", 409);
        amount = booking.balanceAmount;
    }

    const order = await razorpay.orders.create({
        amount: Math.round(amount * 100), // paise
        currency: "INR",
        receipt: `booking_${booking._id}_${phase}`,
        notes: { bookingId: booking._id.toString(), phase },
    });

    if (phase === "advance") {
        booking.payment.advance = { ...booking.payment?.advance, orderId: order.id };
    } else {
        booking.payment.balance = { ...booking.payment?.balance, orderId: order.id };
    }
    await booking.save();

    return {
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        keyId: RAZORPAY_KEY_ID, // public key — safe for the browser
        bookingId: booking._id,
        phase,
    };
};

export const verifyPayment = async (data, user) => {
    const { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature, phase = "advance" } = data;
    const booking = await loadOwnedBooking(bookingId, user);

    const expectedOrderId =
        phase === "advance" ? booking.payment?.advance?.orderId : booking.payment?.balance?.orderId;
    if (expectedOrderId !== razorpay_order_id) {
        throw httpError("Order does not match this booking", 400);
    }

    const expected = crypto
        .createHmac("sha256", RAZORPAY_KEY_SECRET)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest("hex");
    if (expected !== razorpay_signature) {
        throw httpError("Payment verification failed", 400);
    }

    if (phase === "advance") await markAdvancePaid(booking, razorpay_payment_id);
    else await markBalancePaid(booking, razorpay_payment_id, "online");
    return booking;
};

/**
 * Razorpay webhook — the AUTHORITATIVE confirmation (the browser /verify can be
 * lost after money is captured). Mounted on the raw body so we can verify the
 * signature over the exact bytes Razorpay signed. Routes to advance vs balance
 * by matching the captured order against the booking's stage order ids.
 */
export const handleWebhook = async (rawBody, signature) => {
    const secret = RAZORPAY_WEBHOOK_SECRET;
    if (!secret) throw httpError("Webhook not configured", 503);

    const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
    const ok =
        expected.length === (signature || "").length &&
        crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature || ""));
    if (!ok) throw httpError("Invalid webhook signature", 400);

    const event = JSON.parse(rawBody.toString("utf8"));

    if (event.event === "payment.captured" || event.event === "order.paid") {
        const payment = event.payload?.payment?.entity;
        const orderId = payment?.order_id || event.payload?.order?.entity?.id;
        if (orderId) {
            const booking = await Booking.findOne({
                $or: [{ "payment.advance.orderId": orderId }, { "payment.balance.orderId": orderId }],
            });
            if (booking) {
                if (booking.payment?.advance?.orderId === orderId) await markAdvancePaid(booking, payment?.id);
                else await markBalancePaid(booking, payment?.id, "online");
            }
        }
    }

    return { received: true };
};
