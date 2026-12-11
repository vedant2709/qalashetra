import { captureError } from "../config/sentry.js";

const errorHandler = (err, req, res, next) => {
    let statusCode = err.statusCode || 500;
    let message = err.message || "Error";

    // --- Normalize known Mongoose / MongoDB errors into proper client errors ---
    if (err.name === "ValidationError") {
        // Mongoose schema validation that slipped past zod
        statusCode = 400;
        message = Object.values(err.errors).map((e) => e.message).join(", ");
    } else if (err.name === "CastError") {
        // e.g. a malformed ObjectId
        statusCode = 400;
        message = `Invalid ${err.path}`;
    } else if (err.code === 11000) {
        // Duplicate unique key — covers the register race the findOne check can't
        statusCode = 409;
        const field = Object.keys(err.keyValue || {})[0] || "field";
        message = `${field} already in use`;
    }

    // Never leak internal details (stack traces, DB messages) on a real 500.
    if (statusCode === 500) {
        console.error(err); // log the real crash server-side only
        captureError(err, { path: req.originalUrl, method: req.method }); // → Sentry (no-op if off)
        message = "Server error";
    }

    // Pass through our own string error codes (e.g. EMAIL_NOT_VERIFIED) so the
    // client can branch on them. Mongo's numeric codes stay internal.
    const body = { message };
    if (typeof err.code === "string") body.code = err.code;

    res.status(statusCode).json(body);
};

export default errorHandler;
