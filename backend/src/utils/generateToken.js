import jwt from "jsonwebtoken";

const generateToken = (userId, role) => {
    return jwt.sign(
        { id: userId, role },          // payload: what we embed in the token
        process.env.JWT_SECRET,        // secret that signs it
        { expiresIn: "7d" }            // token valid for 7 days
    );
};

export default generateToken;