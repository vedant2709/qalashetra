import express from "express";
import protect from "../../middleware/protect.js";
import { validate } from "../../middleware/validate.js";
import { createBookingSchema } from "./booking.validation.js";
import { applyPromoSchema } from "../promo/promo.validation.js";
import { createBooking, getMyBookings, getBooking, applyPromo, removePromo } from "./booking.controller.js";

const router = express.Router();

router.use(protect); // every booking route requires a logged-in user

// Creating a booking only captures intent (no money yet), so a verified email is
// NOT required here — the client can configure + save a booking right after
// signing up. Verification is enforced later, at the payment step (see payments).
router.post("/", validate(createBookingSchema), createBooking);
router.get("/me", getMyBookings);   // must be declared BEFORE "/:id"
router.get("/:id", getBooking);

// Promo code on a booking (owner, unpaid). Discount is computed server-side.
router.post("/:id/apply-promo", validate(applyPromoSchema), applyPromo);
router.post("/:id/remove-promo", removePromo);

export default router;
