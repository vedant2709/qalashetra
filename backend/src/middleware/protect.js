import jwt from "jsonwebtoken";
import User from "../models/User.js";

const protect = async (req, res, next) => {
    try {
        const token = req.cookies.token;          // from cookie-parser
        if (!token) {
            const error = new Error("Not authorized — no token");
            error.statusCode = 401;
            throw error;
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET); // throws if invalid/expired

        const user = await User.findById(decoded.id);   // re-load so deleted users can't act
        if (!user) {
            const error = new Error("Not authorized — user no longer exists");
            error.statusCode = 401;
            throw error;
        }

        req.user = user;   // hand the user to downstream controllers
        next();
    } catch (error) {
        if (!error.statusCode) error.statusCode = 401;   // normalize jwt errors
        next(error);
    }
};

export default protect;