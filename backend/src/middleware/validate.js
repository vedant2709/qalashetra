// Generic request-body validator. Pass it a zod schema; it runs BEFORE the
// controller, so handlers can trust req.body is well-formed.
export const validate = (schema) => (req, res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
        // Collect every field message into one readable 400 error
        const message = result.error.issues.map((i) => i.message).join(", ");
        const error = new Error(message);
        error.statusCode = 400; // client error, NOT a 500
        return next(error);
    }

    // Replace body with the parsed data: trimmed, lowercased, unknown keys
    // stripped. This is also our NoSQL-injection guard — an object like
    // {$gt:""} fails `z.email()` (it's not a string) and never reaches Mongoose.
    req.body = result.data;
    next();
};
