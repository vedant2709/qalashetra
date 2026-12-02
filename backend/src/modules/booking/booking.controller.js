import * as bookingService from "./booking.service.js";
import * as promoService from "../promo/promo.service.js";

export const createBooking = async (req, res, next) => {
    try {
        // client comes from req.user (set by protect) — never from the body.
        // Pass the whole user so the service can check welcome-offer eligibility.
        const booking = await bookingService.createBooking(req.user, req.body);
        res.status(201).json({ booking });
    } catch (error) {
        next(error);
    }
};

export const getMyBookings = async (req, res, next) => {
    try {
        const bookings = await bookingService.getMyBookings(req.user._id);
        res.json({ bookings });
    } catch (error) {
        next(error);
    }
};

export const getBooking = async (req, res, next) => {
    try {
        const booking = await bookingService.getBookingById(req.params.id, req.user);
        res.json({ booking });
    } catch (error) {
        next(error);
    }
};

// Apply a promo code to an unpaid booking (discount computed server-side).
export const applyPromo = async (req, res, next) => {
    try {
        const booking = await bookingService.getBookingById(req.params.id, req.user);
        const updated = await promoService.applyPromoToBooking(booking, req.body.code);
        res.json({ booking: updated });
    } catch (error) {
        next(error);
    }
};

// Remove the applied promo code from an unpaid booking.
export const removePromo = async (req, res, next) => {
    try {
        const booking = await bookingService.getBookingById(req.params.id, req.user);
        const updated = await promoService.removePromoFromBooking(booking);
        res.json({ booking: updated });
    } catch (error) {
        next(error);
    }
};
