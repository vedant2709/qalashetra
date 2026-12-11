import User from "../../models/User.js";
import generateToken from "../../utils/generateToken.js";
import { generateSecureToken, generateOtpCode, hashToken } from "../../utils/secureToken.js";
import { REFRESH_TOKEN_TTL_MS } from "../../utils/cookieOptions.js";
import { sendMail, isMailConfigured } from "../../config/mailer.js";
import { verificationEmail } from "../../utils/emailTemplates.js";

const httpError = (message, statusCode) => {
    const e = new Error(message);
    e.statusCode = statusCode;
    return e;
};

const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000; // 24h
const MAX_REFRESH_TOKENS = 10;                   // cap active sessions per user
const MAX_VERIFY_ATTEMPTS = 5;                   // wrong-code guesses before lock-out

// The ONLY shape we ever return to the client — never the password hash or
// any token material stored on the user.
const safeUser = (user) => ({
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    artistApproval: user.artistApproval,
    emailVerified: user.emailVerified,
});

// Stamp fresh email-verification secrets onto the user doc (does NOT save): a
// long token for the click-link AND a 6-digit code for in-page entry. Resets the
// wrong-guess counter. Returns both raw values for the email.
const setEmailVerifyToken = (user) => {
    const rawToken = generateSecureToken();
    const rawCode = generateOtpCode();
    user.emailVerifyTokenHash = hashToken(rawToken);
    user.emailVerifyCodeHash = hashToken(rawCode);
    user.emailVerifyExpires = new Date(Date.now() + EMAIL_VERIFY_TTL_MS);
    user.emailVerifyAttempts = 0;
    return { rawToken, rawCode };
};

const sendVerificationEmail = async (user, rawToken, rawCode) => {
    const verifyUrl = `${process.env.CLIENT_URL}/verify-email?token=${rawToken}`;
    const mail = verificationEmail({ name: user.name, verifyUrl, code: rawCode });
    await sendMail({ to: user.email, ...mail, category: "verification" });
};

// Mint an access + refresh token pair. Pushes the hashed refresh token onto the
// user doc (pruning expired ones and capping the list) but leaves saving to the
// caller, so we only write to Mongo once.
const issueTokens = (user) => {
    const accessToken = generateToken(user._id, user.role);

    const rawRefresh = generateSecureToken();
    const now = Date.now();
    const kept = (user.refreshTokens || []).filter((t) => t.expiresAt.getTime() > now);
    kept.push({
        tokenHash: hashToken(rawRefresh),
        expiresAt: new Date(now + REFRESH_TOKEN_TTL_MS),
        createdAt: new Date(now),
    });
    // Keep only the most recent N sessions (oldest drop off).
    user.refreshTokens = kept.slice(-MAX_REFRESH_TOKENS);

    return { accessToken, refreshToken: rawRefresh };
};

export const registerUser = async ({ name, email, password, phone, role }) => {
    // 1. Is this email already taken?
    const existing = await User.findOne({ email });
    if (existing) throw httpError("Email already in use", 409);

    // 2. Never trust a role from the request body.
    const allowedRoles = ["client", "artist"];
    const safeRole = allowedRoles.includes(role) ? role : "client";

    // 3. Create the user (password hashed by the model hook). Artists start as
    //    "draft" — they fill their profile, then submit for review.
    const user = await User.create({
        name, email, password, phone, role: safeRole,
        ...(safeRole === "artist" ? { artistApproval: "draft" } : {}),
    });

    // 4. Email verification token + tokens for an immediate logged-in session.
    const { rawToken, rawCode } = setEmailVerifyToken(user);
    const tokens = issueTokens(user);
    await user.save();

    // 5. Send the verification email. Best-effort: a mail outage must NOT fail
    //    signup — the user is created and can request a resend.
    try {
        await sendVerificationEmail(user, rawToken, rawCode);
    } catch (err) {
        console.error("✉️  Verification email failed to send:", err.message);
    }

    return { user: safeUser(user), ...tokens };
};

export const loginUser = async ({ email, password }) => {
    // Need password (select:false) and refreshTokens (select:false) to verify
    // the login and to append the new session.
    const user = await User.findOne({ email }).select("+password +refreshTokens");

    // ONE vague error for both cases — don't reveal whether the email exists.
    if (!user || !(await user.comparePassword(password))) {
        throw httpError("Invalid email or password", 401);
    }

    const tokens = issueTokens(user);
    await user.save();

    return { user: safeUser(user), ...tokens };
};

// Exchange a valid refresh token for a new access+refresh pair, ROTATING the
// refresh token (the presented one is removed, a new one issued).
export const refreshSession = async (rawRefreshToken) => {
    if (!rawRefreshToken) throw httpError("Not authorized — no refresh token", 401);

    const tokenHash = hashToken(rawRefreshToken);
    const user = await User.findOne({ "refreshTokens.tokenHash": tokenHash }).select("+refreshTokens");
    if (!user) throw httpError("Not authorized — invalid session", 401);

    const match = user.refreshTokens.find((t) => t.tokenHash === tokenHash);
    // Drop the used token (rotation) regardless of outcome.
    user.refreshTokens = user.refreshTokens.filter((t) => t.tokenHash !== tokenHash);

    if (!match || match.expiresAt.getTime() <= Date.now()) {
        await user.save();
        throw httpError("Not authorized — session expired", 401);
    }

    const tokens = issueTokens(user);
    await user.save();
    return { user: safeUser(user), ...tokens };
};

// Remove a single session (the one tied to this refresh token). Idempotent.
export const logoutUser = async (rawRefreshToken) => {
    if (!rawRefreshToken) return;
    const tokenHash = hashToken(rawRefreshToken);
    await User.updateOne(
        { "refreshTokens.tokenHash": tokenHash },
        { $pull: { refreshTokens: { tokenHash } } },
    );
};

// Consume an email-verification token: flip emailVerified and clear the token.
export const verifyEmail = async (rawToken) => {
    if (!rawToken || typeof rawToken !== "string") {
        throw httpError("Invalid or expired verification link", 400);
    }
    const tokenHash = hashToken(rawToken);
    const user = await User.findOne({ emailVerifyTokenHash: tokenHash })
        .select("+emailVerifyTokenHash +emailVerifyExpires");

    if (!user || !user.emailVerifyExpires || user.emailVerifyExpires.getTime() <= Date.now()) {
        throw httpError("Invalid or expired verification link", 400);
    }

    user.emailVerified = true;
    user.emailVerifyTokenHash = undefined;
    user.emailVerifyExpires = undefined;
    await user.save();

    return { user: safeUser(user) };
};

// In-page verification: the logged-in user types the 6-digit code from their
// email. Brute-force is stopped by a per-user attempt lock (not code entropy).
export const verifyEmailCode = async (userId, code) => {
    const user = await User.findById(userId)
        .select("+emailVerifyCodeHash +emailVerifyExpires +emailVerifyAttempts");
    if (!user) throw httpError("User not found", 404);
    if (user.emailVerified) return { user: safeUser(user) }; // already done — idempotent

    if (!user.emailVerifyCodeHash || !user.emailVerifyExpires || user.emailVerifyExpires.getTime() <= Date.now()) {
        throw httpError("Your code has expired — request a new one", 400);
    }
    if ((user.emailVerifyAttempts || 0) >= MAX_VERIFY_ATTEMPTS) {
        throw httpError("Too many incorrect attempts — request a new code", 429);
    }

    if (hashToken(String(code)) !== user.emailVerifyCodeHash) {
        user.emailVerifyAttempts = (user.emailVerifyAttempts || 0) + 1;
        await user.save();
        throw httpError("Incorrect code — please try again", 400);
    }

    user.emailVerified = true;
    user.emailVerifyTokenHash = undefined;
    user.emailVerifyCodeHash = undefined;
    user.emailVerifyExpires = undefined;
    user.emailVerifyAttempts = 0;
    await user.save();
    return { user: safeUser(user) };
};

// Re-send a verification email to the logged-in user.
export const resendVerification = async (userId) => {
    const user = await User.findById(userId);
    if (!user) throw httpError("User not found", 404);
    if (user.emailVerified) throw httpError("Email is already verified", 409);
    if (!isMailConfigured()) throw httpError("Email service is not configured", 503);

    const { rawToken, rawCode } = setEmailVerifyToken(user);
    await user.save();
    await sendVerificationEmail(user, rawToken, rawCode);
    return { message: "Verification email sent" };
};
