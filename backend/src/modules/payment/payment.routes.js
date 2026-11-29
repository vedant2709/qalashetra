import express from "express";
import protect from "../../middleware/protect.js";
import requireVerifiedEmail from "../../middleware/requireVerifiedEmail.js";
import { validate } from "../../middleware/validate.js";
import { orderSchema, verifySchema } from "./payment.validation.js";
import { createOrder, verifyPayment } from "./payment.controller.js";

const router = express.Router();

router.use(protect); // must be logged in to pay

// Starting a payment requires a verified email (same gate as booking creation).
router.post("/order", requireVerifiedEmail, validate(orderSchema), createOrder);
router.post("/verify", validate(verifySchema), verifyPayment);

export default router;
