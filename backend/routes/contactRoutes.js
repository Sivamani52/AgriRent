import express from "express";
import { submitContactInquiry } from "../controllers/contactController.js";

const router = express.Router();

// Public contact inquiry endpoint (rate-limited in server.js)
router.post("/contact", submitContactInquiry);

export default router;
