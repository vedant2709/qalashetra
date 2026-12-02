import express from "express";
import multer from "multer";
import protect from "../../middleware/protect.js";
import authorize from "../../middleware/authorize.js";
import { validate } from "../../middleware/validate.js";
import { updateProfileSchema } from "./artist.validation.js";
import { getProfile, getDashboard, updateProfile, uploadPortfolio, submitForApproval, startGig, endGig } from "./artist.controller.js";

const router = express.Router();

// Accept a single PDF in memory, max 10 MB
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (file.mimetype !== "application/pdf") {
            const e = new Error("Only PDF files are allowed");
            e.statusCode = 400;
            return cb(e);
        }
        cb(null, true);
    },
});

// Wrap multer so its errors become clean 4xx JSON (not a 500)
const uploadPdf = (req, res, next) =>
    upload.single("portfolio")(req, res, (err) => {
        if (err) {
            err.statusCode = err.code === "LIMIT_FILE_SIZE" ? 400 : err.statusCode || 400;
            if (err.code === "LIMIT_FILE_SIZE") err.message = "PDF must be under 10 MB";
            return next(err);
        }
        next();
    });

// Every artist route: logged in AND an artist
router.use(protect, authorize("artist"));

router.get("/dashboard", getDashboard);
router.get("/profile", getProfile);
router.put("/profile", validate(updateProfileSchema), updateProfile);
router.post("/portfolio", uploadPdf, uploadPortfolio);
router.post("/submit", submitForApproval);

// Time-gated check-in / check-out on an assigned gig (window enforced server-side)
router.post("/gigs/:id/start", startGig);
router.post("/gigs/:id/end", endGig);

export default router;
