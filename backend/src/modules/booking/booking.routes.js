import express from "express";
import protect from "../../middleware/protect.js";
import { validate } from "../../middleware/validate.js";
import { createBookingSchema } from "./booking.validation.js";
import { createBooking, getMyBookings, getBooking } from "./booking.controller.js";

const router = express.Router();

router.use(protect); // every booking route requires a logged-in user

router.post("/", validate(createBookingSchema), createBooking);
router.get("/me", getMyBookings);   // must be declared BEFORE "/:id"
router.get("/:id", getBooking);

export default router;
