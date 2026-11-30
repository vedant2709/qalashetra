import express from "express";
import protect from "../../middleware/protect.js";
import requireVerifiedEmail from "../../middleware/requireVerifiedEmail.js";
import { validate } from "../../middleware/validate.js";
import { createBookingSchema } from "./booking.validation.js";
import { applyPromoSchema } from "../promo/promo.validation.js";
import { createBooking, getMyBookings, getBooking, applyPromo, removePromo } from "./booking.controller.js";

const router = express.Router();

router.use(protect); // every booking route requires a logged-in user

// Creating a booking commits to money → require a verified email.
router.post("/", requireVerifiedEmail, validate(createBookingSchema), createBooking);
router.get("/me", getMyBookings);   // must be declared BEFORE "/:id"
router.get("/:id", getBooking);

// Promo code on a booking (owner, unpaid). Discount is computed server-side.
router.post("/:id/apply-promo", validate(applyPromoSchema), applyPromo);
router.post("/:id/remove-promo", removePromo);

export default router;
