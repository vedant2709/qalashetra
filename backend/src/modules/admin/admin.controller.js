import * as adminService from "./admin.service.js";
import * as promoService from "../promo/promo.service.js";
import { listQuerySchema, artistQuerySchema } from "./admin.validation.js";

export const listBookings = async (req, res, next) => {
    try {
        // Validate query params here (Express 5 req.query is read-only)
        const parsed = listQuerySchema.safeParse(req.query);
        if (!parsed.success) {
            const e = new Error(parsed.error.issues.map((i) => i.message).join(", "));
            e.statusCode = 400;
            throw e;
        }
        const bookings = await adminService.listBookings(parsed.data);
        res.json({ bookings });
    } catch (error) {
        next(error);
    }
};

export const listLeads = async (req, res, next) => {
    try {
        res.json({ leads: await adminService.listLeads() });
    } catch (error) {
        next(error);
    }
};

export const getEarnings = async (req, res, next) => {
    try {
        res.json(await adminService.getEarnings());
    } catch (error) {
        next(error);
    }
};

export const getEmailStats = async (req, res, next) => {
    try {
        res.json(await adminService.getEmailStats());
    } catch (error) {
        next(error);
    }
};

export const listArtists = async (req, res, next) => {
    try {
        const parsed = artistQuerySchema.safeParse(req.query);
        if (!parsed.success) {
            const e = new Error(parsed.error.issues.map((i) => i.message).join(", "));
            e.statusCode = 400;
            throw e;
        }
        res.json({ artists: await adminService.listArtists(parsed.data) });
    } catch (error) {
        next(error);
    }
};

export const setApproval = async (req, res, next) => {
    try {
        const artist = await adminService.setApproval(req.params.id, req.body.status);
        res.json({ artist });
    } catch (error) {
        next(error);
    }
};

export const assignArtists = async (req, res, next) => {
    try {
        const booking = await adminService.assignArtists(req.params.id, req.body.artistIds);
        res.json({ booking });
    } catch (error) {
        next(error);
    }
};

export const updateStatus = async (req, res, next) => {
    try {
        const booking = await adminService.updateStatus(req.params.id, req.body.status);
        res.json({ booking });
    } catch (error) {
        next(error);
    }
};

export const markBalanceCollected = async (req, res, next) => {
    try {
        const booking = await adminService.markBalanceCollected(req.params.id);
        res.json({ booking });
    } catch (error) {
        next(error);
    }
};

// --- Promo codes ---
export const listPromos = async (req, res, next) => {
    try {
        res.json({ promos: await promoService.listPromos() });
    } catch (error) {
        next(error);
    }
};

export const createPromo = async (req, res, next) => {
    try {
        const promo = await promoService.createPromo(req.body, req.user._id);
        res.status(201).json({ promo });
    } catch (error) {
        next(error);
    }
};

export const updatePromo = async (req, res, next) => {
    try {
        const promo = await promoService.updatePromo(req.params.id, req.body);
        res.json({ promo });
    } catch (error) {
        next(error);
    }
};
