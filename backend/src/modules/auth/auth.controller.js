import * as authService from "./auth.service.js";
import { authCookieOptions } from "../../utils/cookieOptions.js";

export const register = async (req, res, next) => {
    try {
        const { user, token } = await authService.registerUser(req.body);
        res.cookie("token", token, authCookieOptions);   // set httpOnly cookie
        res.status(201).json({ user });                  // return user, NOT the token
    } catch (error) {
        next(error); // hand any error to the error-handler middleware
    }
};

export const login = async (req, res, next) => {
    try {
        const { user, token } = await authService.loginUser(req.body);
        res.cookie("token", token, authCookieOptions);
        res.status(200).json({ user });
    } catch (error) {
        next(error);
    }
};

export const logout = (req, res) => {
    // clearCookie must use the SAME options (minus maxAge) or the browser won't match it
    res.clearCookie("token", { ...authCookieOptions, maxAge: undefined });
    res.status(200).json({ message: "Logged out" });
};