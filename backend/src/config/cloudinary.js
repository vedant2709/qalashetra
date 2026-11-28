import { v2 as cloudinary } from "cloudinary";

// Configure only when all keys exist, so the app boots without them.
// Upload endpoints return a clear 503 until the keys are set in .env.
export let configured = false;

if (
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
) {
    cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET,
    });
    configured = true;
} else {
    console.warn("⚠️  Cloudinary keys not set — portfolio upload is disabled.");
}

export default cloudinary;
