import crypto from "crypto";

/**
 * Opaque secret-token helpers, used for both email-verification links and
 * refresh tokens.
 *
 * We generate a high-entropy random string, hand the RAW value to the user
 * (in the email link / refresh cookie) and store ONLY its SHA-256 hash in the
 * database. That way a leaked DB dump can't be used to verify emails or mint
 * sessions — same reasoning as hashing passwords. SHA-256 (not bcrypt) is fine
 * here because the input is already 256 bits of randomness, not a guessable
 * secret, so there's nothing to brute-force.
 */

export const generateSecureToken = () => crypto.randomBytes(32).toString("hex");

export const hashToken = (raw) => crypto.createHash("sha256").update(raw).digest("hex");

// A 6-digit numeric code (OTP-style) for in-page email verification. Uses a CSPRNG
// and zero-pads so "000123" stays six digits. Brute-force is stopped by the
// attempt-lock in the verify flow, not by the code's entropy.
export const generateOtpCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
