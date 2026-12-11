import express from "express";
import protect from "../../middleware/protect.js";
import authorize from "../../middleware/authorize.js";
import { validate } from "../../middleware/validate.js";
import { assignSchema, statusSchema, approvalSchema } from "./admin.validation.js";
import { createPromoSchema, updatePromoSchema } from "../promo/promo.validation.js";
import * as admin from "./admin.controller.js";

const router = express.Router();

// Every admin route: must be logged in AND an admin
router.use(protect, authorize("admin"));

router.get("/bookings", admin.listBookings);   // Request Queue (?status=requested)
router.get("/leads", admin.listLeads);          // unpaid warm leads
router.get("/artists", admin.listArtists);      // all artists (+ approval & profile)
router.get("/earnings", admin.getEarnings);     // platform commission earnings
router.get("/email-stats", admin.getEmailStats); // transactional email usage

router.patch("/bookings/:id/assign", validate(assignSchema), admin.assignArtists);
router.patch("/bookings/:id/status", validate(statusSchema), admin.updateStatus);
router.patch("/bookings/:id/collect-balance", admin.markBalanceCollected);
router.patch("/artists/:id/approval", validate(approvalSchema), admin.setApproval);

// Promo codes
router.get("/promos", admin.listPromos);
router.post("/promos", validate(createPromoSchema), admin.createPromo);
router.patch("/promos/:id", validate(updatePromoSchema), admin.updatePromo);

export default router;
