import User from "../../models/User.js";
import generateToken from "../../utils/generateToken.js";

export const registerUser = async ({ name, email, password, phone, role }) => {
    // 1. Is this email already taken?
    const existing = await User.findOne({ email });
    if (existing) {
        const error = new Error("Email already in use");
        error.statusCode = 409; // 409 = Conflict
        throw error;
    }

    // 2. Never trust a role from the request body (see note below)
    const allowedRoles = ["client", "artist"];
    const safeRole = allowedRoles.includes(role) ? role : "client";

    // 3. Create the user (password gets hashed automatically by the model hook).
    //    Artists start as "draft" — they fill their profile, then submit for review.
    const user = await User.create({
        name, email, password, phone, role: safeRole,
        ...(safeRole === "artist" ? { artistApproval: "draft" } : {}),
    });

    // 4. Issue a token so they're logged in right after signing up
    const token = generateToken(user._id, user.role);

    // 5. Return a SAFE user object (never the password hash)
    return {
        user: {
            id: user._id, name: user.name, email: user.email,
            role: user.role, artistApproval: user.artistApproval,
        },
        token,
    };
}

export const loginUser = async ({ email, password }) => {
    // 1. Find the user. password has `select:false` in the schema,
    //    so we must explicitly ask for it with .select("+password")
    const user = await User.findOne({ email }).select("+password");

    // 2. Use ONE vague error for both cases — don't reveal whether
    //    the email exists or the password was wrong (prevents account probing)
    if (!user || !(await user.comparePassword(password))) {
        const error = new Error("Invalid email or password");
        error.statusCode = 401; // 401 = Unauthorized
        throw error;
    }

    // 3. Issue a fresh token (same helper register uses)
    const token = generateToken(user._id, user.role);

    // 4. Return the SAME safe shape as register — never the password hash
    return {
        user: {
            id: user._id, name: user.name, email: user.email,
            role: user.role, artistApproval: user.artistApproval,
        },
        token,
    };
}