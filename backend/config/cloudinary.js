import "./env.js";
import { v2 as cloudinary } from "cloudinary";

const cloudName = String(process.env.CLOUDINARY_CLOUD_NAME || "").trim();
const apiKey = String(process.env.CLOUDINARY_API_KEY || "").trim();
const apiSecret = String(process.env.CLOUDINARY_API_SECRET || "").trim();

cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret
});

if (cloudName && apiKey && apiSecret) {
    cloudinary.api.ping()
        .then(() => {
            console.log("✅ Cloudinary connected successfully");
        })
        .catch((error) => {
            const reason =
                error?.error?.message ||
                error?.message ||
                error?.code ||
                (typeof error === "string" ? error : JSON.stringify(error));
            console.error("❌ Cloudinary connection failed:", reason || "Unknown Cloudinary error");
        });
} else {
    console.warn("⚠️ Cloudinary credentials missing or incomplete in environment variables");
}

export default cloudinary;
