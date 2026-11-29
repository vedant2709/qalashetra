
const isProd = process.env.NODE_ENV === "production";

// Shared httpOnly cookie base — JS can never read these; cross-site in prod.
const base = {
    httpOnly: true,                      // cookie — JS can never read it
    secure: isProd,                      // HTTPS-only in prod (required for SameSite=None)
    sameSite: isProd ? "none" : "lax",   // cross-site in prod, easy localhost in dev
};

// Access token — short-lived (15m), matches the JWT expiry in generateToken.js.
export const authCookieOptions = {
    ...base,
    maxAge: 15 * 60 * 1000,              // 15 minutes
};

// Refresh token — long-lived (30d). Rotated on every use.
export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const refreshCookieOptions = {
    ...base,
    maxAge: REFRESH_TOKEN_TTL_MS,        // 30 days
};