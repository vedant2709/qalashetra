/**
 * Soft gate: a logged-in user may browse, but must have a verified email before
 * taking money-related actions (creating a booking, starting a payment).
 *
 * Runs AFTER `protect`, so req.user is set. Admins and artists are exempt —
 * admins are seeded verified and the gate is aimed at the client booking flow.
 */
const requireVerifiedEmail = (req, res, next) => {
    if (req.user?.emailVerified || req.user?.role === "admin") return next();

    const error = new Error("Please verify your email address to continue.");
    error.statusCode = 403;
    error.code = "EMAIL_NOT_VERIFIED"; // lets the frontend show the verify banner/CTA
    next(error);
};

export default requireVerifiedEmail;
