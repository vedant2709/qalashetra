// Reached only when no route matched. Turns it into a JSON 404 that flows
// through the central error handler (so every response stays JSON).
const notFound = (req, res, next) => {
    const error = new Error(`Not found - ${req.method} ${req.originalUrl}`);
    error.statusCode = 404;
    next(error);
};

export default notFound;
