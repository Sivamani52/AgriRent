import pool from "../db.js";
import { sendEmail, isValidEmail, escapeHtml } from "../services/emailService.js";

const PHONE_REGEX = /^[6-9]\d{9}$/;

/**
 * Submit a public contact inquiry.
 * Persists record in MySQL contact_inquiries table and notifies support via Brevo when available.
 * Route: POST /api/contact
 * Access: Public (rate limited)
 */
export const submitContactInquiry = async (req, res) => {
    try {
        const { name, email, phone, role, subject, message } = req.body || {};

        const trimmedName = typeof name === "string" ? name.trim() : "";
        const trimmedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
        const trimmedPhone = phone !== undefined && phone !== null ? String(phone).trim() : "";
        const trimmedRole = typeof role === "string" ? role.trim().slice(0, 50) : "General Inquiry";
        const trimmedSubject = typeof subject === "string" ? subject.trim() : "";
        const trimmedMessage = typeof message === "string" ? message.trim() : "";

        if (trimmedName.length < 2 || trimmedName.length > 100) {
            return res.status(400).json({
                success: false,
                message: "Full name must be between 2 and 100 characters"
            });
        }

        if (!isValidEmail(trimmedEmail) || trimmedEmail.length > 150) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address"
            });
        }

        if (trimmedPhone && !PHONE_REGEX.test(trimmedPhone)) {
            return res.status(400).json({
                success: false,
                message: "Phone number must be a valid 10-digit Indian mobile number"
            });
        }

        if (trimmedSubject.length < 3 || trimmedSubject.length > 150) {
            return res.status(400).json({
                success: false,
                message: "Subject must be between 3 and 150 characters"
            });
        }

        if (trimmedMessage.length < 10 || trimmedMessage.length > 2000) {
            return res.status(400).json({
                success: false,
                message: "Message must be between 10 and 2000 characters"
            });
        }

        const clientIp = req.ip ? String(req.ip).slice(0, 64) : null;

        const insertResult = await pool.query(
            `INSERT INTO contact_inquiries (name, email, phone, role_type, subject, message, ip_address, email_sent)
             VALUES ($1, $2, $3, $4, $5, $6, $7, FALSE)
             RETURNING id`,
            [
                trimmedName,
                trimmedEmail,
                trimmedPhone || null,
                trimmedRole || "General Inquiry",
                trimmedSubject,
                trimmedMessage,
                clientIp
            ]
        );

        const inquiryId = insertResult.rows[0].id;
        const supportRecipient = process.env.BREVO_SENDER_EMAIL;
        let emailDispatched = false;

        if (supportRecipient && isValidEmail(supportRecipient)) {
            const safeHtml = `
                <div style="font-family: Arial, sans-serif; color: #1e293b; line-height: 1.5;">
                    <h2 style="color: #166534;">New AgriRent Contact Inquiry #${inquiryId}</h2>
                    <p><strong>Name:</strong> ${escapeHtml(trimmedName)}</p>
                    <p><strong>Email:</strong> ${escapeHtml(trimmedEmail)}</p>
                    <p><strong>Phone:</strong> ${escapeHtml(trimmedPhone || "Not provided")}</p>
                    <p><strong>Category / Role:</strong> ${escapeHtml(trimmedRole || "General Inquiry")}</p>
                    <p><strong>Subject:</strong> ${escapeHtml(trimmedSubject)}</p>
                    <hr style="border: 0; border-top: 1px solid #e2e8f0;" />
                    <p style="white-space: pre-wrap;">${escapeHtml(trimmedMessage)}</p>
                </div>
            `;

            const mailRes = await sendEmail({
                to: supportRecipient,
                toName: "AgriRent Support Team",
                subject: `[AgriRent Contact #${inquiryId}] ${trimmedSubject}`,
                htmlContent: safeHtml
            });

            if (mailRes?.success && !mailRes?.mock) {
                emailDispatched = true;
                await pool.query("UPDATE contact_inquiries SET email_sent = TRUE WHERE id = $1", [inquiryId]);
            }
        }

        return res.status(201).json({
            success: true,
            message: "Thank you for contacting AgriRent. Your inquiry has been recorded successfully.",
            data: {
                inquiryId,
                name: trimmedName,
                subject: trimmedSubject,
                emailDispatched
            }
        });
    } catch (error) {
        console.error("Submit contact inquiry error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to submit contact inquiry. Please try again later."
        });
    }
};

export default { submitContactInquiry };
