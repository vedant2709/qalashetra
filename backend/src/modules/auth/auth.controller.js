import * as authService from "./auth.service.js";
import { authCookieOptions, refreshCookieOptions } from "../../utils/cookieOptions.js";

// Set both httpOnly cookies (short access + long refresh) in one place.
const setAuthCookies = (res, { accessToken, refreshToken }) => {
    res.cookie("token", accessToken, authCookieOptions);
    res.cookie("refreshToken", refreshToken, refreshCookieOptions);
};

const clearAuthCookies = (res) => {
    res.clearCookie("token", { ...authCookieOptions, maxAge: undefined });
    res.clearCookie("refreshToken", { ...refreshCookieOptions, maxAge: undefined });
};

export const register = async (req, res, next) => {
    try {
        const { user, accessToken, refreshToken } = await authService.registerUser(req.body);
        setAuthCookies(res, { accessToken, refreshToken });
        res.status(201).json({ user });
    } catch (error) {
        next(error);
    }
};

export const login = async (req, res, next) => {
    try {
        const { user, accessToken, refreshToken } = await authService.loginUser(req.body);
        setAuthCookies(res, { accessToken, refreshToken });
        res.status(200).json({ user });
    } catch (error) {
        next(error);
    }
};

// Rotate the refresh token and re-issue a fresh access token. Called by the
// frontend automatically when an access token has expired.
export const refresh = async (req, res, next) => {
    try {
        const { user, accessToken, refreshToken } = await authService.refreshSession(req.cookies.refreshToken);
        setAuthCookies(res, { accessToken, refreshToken });
        res.status(200).json({ user });
    } catch (error) {
        // A bad/expired refresh token is a dead session — clear the cookies so
        // the browser stops replaying it.
        clearAuthCookies(res);
        next(error);
    }
};

export const logout = async (req, res, next) => {
    try {
        await authService.logoutUser(req.cookies.refreshToken); // revoke this session server-side
        clearAuthCookies(res);
        res.status(200).json({ message: "Logged out" });
    } catch (error) {
        next(error);
    }
};

export const verifyEmail = async (req, res, next) => {
    try {
        const { user } = await authService.verifyEmail(req.body.token);
        res.status(200).json({ user });
    } catch (error) {
        next(error);
    }
};

export const verifyEmailCode = async (req, res, next) => {
    try {
        const { user } = await authService.verifyEmailCode(req.user._id, req.body.code);
        res.status(200).json({ user });
    } catch (error) {
        next(error);
    }
};

export const resendVerification = async (req, res, next) => {
    try {
        const result = await authService.resendVerification(req.user._id);
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};
