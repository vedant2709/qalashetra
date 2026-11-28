// Role gate. Use AFTER `protect` (which sets req.user).
//   router.get("/queue", protect, authorize("admin"), handler)
const authorize = (...roles) => (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
        const error = new Error("Forbidden — insufficient permissions");
        error.statusCode = 403;
        return next(error);
    }
    next();
};

export default authorize;
