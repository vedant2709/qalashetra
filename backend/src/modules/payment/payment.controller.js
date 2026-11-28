import * as paymentService from "./payment.service.js";

export const createOrder = async (req, res, next) => {
    try {
        const order = await paymentService.createOrder(req.body.bookingId, req.user);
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
