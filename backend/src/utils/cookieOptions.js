
const isProd = process.env.NODE_ENV === "production";

export const authCookieOptions = {
    httpOnly: true,                      // JWT cookie — JS can never read it
    secure: isProd,                      // HTTPS-only in prod (required for SameSite=None)
    sameSite: isProd ? "none" : "lax",   // cross-site in prod, easy localhost in dev
    maxAge: 7 * 24 * 60 * 60 * 1000,     // 7 days — matches the JWT expiry
};