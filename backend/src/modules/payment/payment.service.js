import crypto from "crypto";
import mongoose from "mongoose";
import razorpay from "../../config/razorpay.js";
import Booking from "../../models/Booking.js";

const httpError = (message, statusCode) => {
    const e = new Error(message);
    e.statusCode = statusCode;
    return e;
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

    // Idempotent: only move requested → paid once
    if (booking.status === "requested") {
        booking.status = "paid";
        booking.payment.paymentId = razorpay_payment_id;
        booking.payment.paidAt = new Date();
        await booking.save();
    }
    return booking;
};
