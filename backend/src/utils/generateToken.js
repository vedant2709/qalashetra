import jwt from "jsonwebtoken";

// Short-lived ACCESS token. Kept small (15m) so a leaked token has a tight
// blast radius; the long-lived refresh token (see secureToken.js / auth.service)
// silently re-mints it via POST /api/auth/refresh.
export const ACCESS_TOKEN_TTL = "15m";

const generateToken = (userId, role) => {
    return jwt.sign(
        { id: userId, role },          // payload: what we embed in the token
        process.env.JWT_SECRET,        // secret that signs it
        { expiresIn: ACCESS_TOKEN_TTL }
    );
};

export default generateToken;