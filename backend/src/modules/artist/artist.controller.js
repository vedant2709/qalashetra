import * as artistService from "./artist.service.js";

export const getProfile = async (req, res, next) => {
    try {
        const profile = await artistService.getMyProfile(req.user._id);
        res.json({ profile });
    } catch (error) {
        next(error);
    }
};

export const getDashboard = async (req, res, next) => {
    try {
        const data = await artistService.getDashboard(req.user._id);
        res.json(data);
    } catch (error) {
        next(error);
    }
};

export const submitForApproval = async (req, res, next) => {
    try {
        const result = await artistService.submitForApproval(req.user);
        res.json(result);
    } catch (error) {
        next(error);
    }
};

export const updateProfile = async (req, res, next) => {
    try {
        const profile = await artistService.updateProfile(req.user._id, req.body);
        res.json({ profile });
    } catch (error) {
        next(error);
    }
};

export const uploadPortfolio = async (req, res, next) => {
    try {
        const profile = await artistService.uploadPortfolio(req.user, req.file);
        res.status(201).json({ profile });
    } catch (error) {
        next(error);
    }
};

export const startGig = async (req, res, next) => {
    try {
        const booking = await artistService.startGig(req.user._id, req.params.id);
        res.json({ booking });
    } catch (error) {
        next(error);
    }
};

export const endGig = async (req, res, next) => {
    try {
        const booking = await artistService.endGig(req.user._id, req.params.id);
        res.json({ booking });
    } catch (error) {
        next(error);
    }
};
