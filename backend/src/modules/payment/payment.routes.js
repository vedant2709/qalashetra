import express from "express";
import protect from "../../middleware/protect.js";
import { validate } from "../../middleware/validate.js";
import { orderSchema, verifySchema } from "./payment.validation.js";
import { createOrder, verifyPayment } from "./payment.controller.js";

const router = express.Router();

router.use(protect); // must be logged in to pay

router.post("/order", validate(orderSchema), createOrder);
router.post("/verify", validate(verifySchema), verifyPayment);

export default router;
