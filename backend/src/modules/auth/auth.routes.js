import express from "express";
import { register, login, logout } from "./auth.controller.js";
import protect from "../../middleware/protect.js";
import { validate } from "../../middleware/validate.js";
import { registerSchema, loginSchema } from "./auth.validation.js";

const router = express.Router();

router.post("/register", validate(registerSchema), register);
router.post("/login", validate(loginSchema), login);
router.post("/logout", logout);

// Example protected route — proves the cookie + protect middleware work
router.get("/me", protect, (req, res) => res.json({ user: req.user }));

export default router;