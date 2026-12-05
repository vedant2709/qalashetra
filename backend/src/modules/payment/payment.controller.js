import * as paymentService from "./payment.service.js";

export const createOrder = async (req, res, next) => {
    try {
        const order = await paymentService.createOrder(req.body.bookingId, req.user, req.body.phase);
        res.status(201).json(order);
    } catch (error) {
        next(error);
    }
};

export const verifyPayment = async (req, res, next) => {
    try {
        const booking = await paymentService.verifyPayment(req.body, req.user);
        res.json({ booking });
    } catch (error) {
        next(error);
    }
};

// Razorpay → our server. req.body is a raw Buffer (see app.js). No auth/CSRF:
// authenticity is proven by the HMAC signature, not a cookie.
export const webhook = async (req, res, next) => {
    try {
        const result = await paymentService.handleWebhook(req.body, req.headers["x-razorpay-signature"]);
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};
