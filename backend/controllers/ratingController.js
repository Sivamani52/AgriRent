import pool from "../db.js";
import { parsePositiveInt } from "../utils/responseHelper.js";
import { createNotification } from "../services/inAppNotificationService.js";
import { sendEquipmentRatingReceivedEmail } from "../services/notificationService.js";

const RATING_LABELS = {
    1: "Poor",
    2: "Fair",
    3: "Good",
    4: "Very Good",
    5: "Excellent"
};

function validateRatingPayload(body = {}) {
    const rawRating = body.rating;
    const numericRating = Number(rawRating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
        return { error: "Rating must be a whole number between 1 and 5" };
    }

    const rawText = body.review_text !== undefined ? body.review_text : body.reviewText;
    let cleanText = null;
    if (rawText !== undefined && rawText !== null && String(rawText).trim() !== "") {
        cleanText = String(rawText).trim();
        if (cleanText.length > 1000) {
            return { error: "Review comment must not exceed 1000 characters" };
        }
    }

    return { rating: numericRating, reviewText: cleanText };
}

/**
 * Farmer submits a 5-star rating & optional written review for a completed & returned booking.
 * POST /api/bookings/:bookingId/rating
 * Access: FARMER only (must be the farmer on that booking)
 */
export const submitBookingRating = async (req, res) => {
    const connection = await pool.connect();
    try {
        const bookingId = parsePositiveInt(req.params.bookingId);
        if (!bookingId) {
            return res.status(400).json({ success: false, message: "Invalid booking ID" });
        }

        const parsed = validateRatingPayload(req.body);
        if (parsed.error) {
            return res.status(400).json({ success: false, message: parsed.error });
        }

        const { rows: bkRows } = await connection.query(
            `SELECT
                b.id,
                b.equipment_id,
                b.farmer_id,
                b.status,
                b.return_completed_at,
                f.user_id AS farmer_user_id,
                fu.full_name AS farmer_name,
                e.name AS equipment_name,
                o.user_id AS owner_user_id,
                ou.full_name AS owner_name,
                ou.email AS owner_email
             FROM bookings b
             JOIN farmers f ON b.farmer_id = f.id
             JOIN users fu ON f.user_id = fu.id
             JOIN equipment e ON b.equipment_id = e.id
             JOIN owners o ON e.owner_id = o.id
             JOIN users ou ON o.user_id = ou.id
             WHERE b.id = $1
             LIMIT 1`,
            [bookingId]
        );

        if (bkRows.length === 0) {
            return res.status(404).json({ success: false, message: "Booking not found" });
        }

        const bk = bkRows[0];
        if (Number(bk.farmer_user_id) !== Number(req.user.id)) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to rate another farmer's booking"
            });
        }

        if (bk.status !== "COMPLETED") {
            return res.status(400).json({
                success: false,
                message: "You can submit a rating only after the booking is completed and equipment is returned"
            });
        }

        // Verify equipment return completion (either timestamp recorded or FINAL inspection confirmed)
        let isReturned = Boolean(bk.return_completed_at);
        if (!isReturned) {
            const { rows: finalRows } = await connection.query(
                `SELECT id FROM equipment_inspections
                 WHERE booking_id = $1 AND inspection_stage = 'FINAL'
                 LIMIT 1`,
                [bookingId]
            );
            isReturned = finalRows.length > 0;
        }
        if (!isReturned) {
            return res.status(400).json({
                success: false,
                message: "Equipment return condition check must be completed before rating"
            });
        }

        const { rows: existing } = await connection.query(
            "SELECT id FROM equipment_ratings WHERE booking_id = $1 LIMIT 1",
            [bookingId]
        );
        if (existing.length > 0) {
            return res.status(409).json({
                success: false,
                message: "You have already rated this booking. You can update your existing review instead."
            });
        }

        const insRes = await connection.query(
            `INSERT INTO equipment_ratings (booking_id, equipment_id, farmer_id, rating, review_text)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id`,
            [bookingId, bk.equipment_id, bk.farmer_id, parsed.rating, parsed.reviewText]
        );

        const { rows: savedRows } = await connection.query(
            `SELECT id, booking_id, equipment_id, farmer_id, rating, review_text, created_at, updated_at
             FROM equipment_ratings WHERE id = $1`,
            [insRes.rows[0].id]
        );

        const label = RATING_LABELS[parsed.rating] || `${parsed.rating} Stars`;
        createNotification({
            userId: bk.owner_user_id,
            title: `New ${parsed.rating}-Star Review (${label})`,
            titleTe: `కొత్త ${parsed.rating}-నక్షత్రాల సమీక్ష అందింది`,
            message: `${bk.farmer_name} rated "${bk.equipment_name}" ${parsed.rating}/5 (${label}) for Booking #${bookingId}.${parsed.reviewText ? ` "${parsed.reviewText.slice(0, 120)}"` : ""}`,
            messageTe: `బుకింగ్ #${bookingId} కోసం ${bk.farmer_name} "${bk.equipment_name}" కు ${parsed.rating}/5 రేటింగ్ ఇచ్చారు.`,
            notificationType: "EQUIPMENT_RATING_RECEIVED",
            category: "EQUIPMENT",
            priority: "INFO",
            relatedEntityType: "EQUIPMENT",
            relatedEntityId: bk.equipment_id,
            actionUrl: "/owner/dashboard",
            dedupKey: `rating-${bookingId}`
        });

        sendEquipmentRatingReceivedEmail({
            ownerEmail: bk.owner_email,
            ownerName: bk.owner_name,
            farmerName: bk.farmer_name,
            equipmentName: bk.equipment_name,
            bookingId,
            rating: parsed.rating,
            reviewText: parsed.reviewText
        }).catch((err) => console.error("Rating notification email error:", err));

        return res.status(201).json({
            success: true,
            message: "Thank you! Your equipment rating has been submitted.",
            data: savedRows[0]
        });
    } catch (error) {
        if (error?.code === "23505" || error?.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "A review already exists for this booking"
            });
        }
        console.error("Submit booking rating error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to submit equipment rating"
        });
    } finally {
        connection.release();
    }
};

/**
 * Farmer updates their existing 5-star review for a completed booking.
 * PUT /api/bookings/:bookingId/rating
 * Access: FARMER only (review author)
 */
export const updateBookingRating = async (req, res) => {
    try {
        const bookingId = parsePositiveInt(req.params.bookingId);
        if (!bookingId) {
            return res.status(400).json({ success: false, message: "Invalid booking ID" });
        }

        const parsed = validateRatingPayload(req.body);
        if (parsed.error) {
            return res.status(400).json({ success: false, message: parsed.error });
        }

        const { rows } = await pool.query(
            `SELECT er.id, f.user_id AS farmer_user_id
             FROM equipment_ratings er
             JOIN farmers f ON er.farmer_id = f.id
             WHERE er.booking_id = $1
             LIMIT 1`,
            [bookingId]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "No existing review found for this booking"
            });
        }

        if (Number(rows[0].farmer_user_id) !== Number(req.user.id)) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to edit another farmer's review"
            });
        }

        await pool.query(
            "UPDATE equipment_ratings SET rating = $1, review_text = $2 WHERE id = $3",
            [parsed.rating, parsed.reviewText, rows[0].id]
        );

        const { rows: updated } = await pool.query(
            `SELECT id, booking_id, equipment_id, farmer_id, rating, review_text, created_at, updated_at
             FROM equipment_ratings WHERE id = $1`,
            [rows[0].id]
        );

        return res.status(200).json({
            success: true,
            message: "Your review has been updated successfully.",
            data: updated[0]
        });
    } catch (error) {
        console.error("Update booking rating error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to update equipment review"
        });
    }
};

/**
 * Public: Get aggregated star rating summary and reviews for a specific equipment item.
 * Never exposes private farmer contact details (phone/email).
 * GET /api/equipment/:equipmentId/ratings
 */
export const getEquipmentRatings = async (req, res) => {
    try {
        const equipmentId = parsePositiveInt(req.params.equipmentId);
        if (!equipmentId) {
            return res.status(400).json({ success: false, message: "Invalid equipment ID" });
        }

        const { rows: statsRows } = await pool.query(
            `SELECT
                COUNT(*)::int AS total_reviews,
                COALESCE(ROUND(AVG(rating)::numeric, 1), 0) AS average_rating,
                COALESCE(SUM(CASE WHEN rating = 5 THEN 1 ELSE 0 END), 0)::int AS star_5,
                COALESCE(SUM(CASE WHEN rating = 4 THEN 1 ELSE 0 END), 0)::int AS star_4,
                COALESCE(SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END), 0)::int AS star_3,
                COALESCE(SUM(CASE WHEN rating = 2 THEN 1 ELSE 0 END), 0)::int AS star_2,
                COALESCE(SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END), 0)::int AS star_1
             FROM equipment_ratings
             WHERE equipment_id = $1`,
            [equipmentId]
        );
        const statsRow = statsRows[0];

        const { rows: reviews } = await pool.query(
            `SELECT
                er.id,
                er.booking_id,
                er.equipment_id,
                er.rating,
                er.review_text,
                er.created_at,
                er.updated_at,
                u.full_name AS reviewer_name
             FROM equipment_ratings er
             JOIN farmers f ON er.farmer_id = f.id
             JOIN users u ON f.user_id = u.id
             WHERE er.equipment_id = $1
             ORDER BY er.created_at DESC, er.id DESC
             LIMIT 50`,
            [equipmentId]
        );

        return res.status(200).json({
            success: true,
            data: {
                equipmentId,
                averageRating: Number(statsRow?.average_rating || 0),
                totalReviews: Number(statsRow?.total_reviews || 0),
                distribution: {
                    5: Number(statsRow?.star_5 || 0),
                    4: Number(statsRow?.star_4 || 0),
                    3: Number(statsRow?.star_3 || 0),
                    2: Number(statsRow?.star_2 || 0),
                    1: Number(statsRow?.star_1 || 0)
                },
                reviews
            }
        });
    } catch (error) {
        console.error("Get equipment ratings error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to load equipment ratings"
        });
    }
};

/**
 * Owner: Get recent ratings & aggregate score across all their equipment.
 * GET /api/ratings/owner
 * Access: OWNER only
 */
export const getOwnerRatings = async (req, res) => {
    try {
        const { rows: ownerRows } = await pool.query("SELECT id FROM owners WHERE user_id = $1 LIMIT 1", [req.user.id]);
        if (ownerRows.length === 0) {
            return res.status(404).json({ success: false, message: "Owner profile not found" });
        }
        const ownerId = ownerRows[0].id;

        const { rows: summaryRows } = await pool.query(
            `SELECT
                COUNT(er.id)::int AS total_reviews,
                COALESCE(ROUND(AVG(er.rating)::numeric, 1), 0) AS average_rating
             FROM equipment_ratings er
             JOIN equipment e ON er.equipment_id = e.id
             WHERE e.owner_id = $1`,
            [ownerId]
        );
        const summary = summaryRows[0];

        const { rows: reviews } = await pool.query(
            `SELECT
                er.id,
                er.booking_id,
                er.equipment_id,
                e.name AS equipment_name,
                er.rating,
                er.review_text,
                er.created_at,
                u.full_name AS reviewer_name
             FROM equipment_ratings er
             JOIN equipment e ON er.equipment_id = e.id
             JOIN farmers f ON er.farmer_id = f.id
             JOIN users u ON f.user_id = u.id
             WHERE e.owner_id = $1
             ORDER BY er.created_at DESC, er.id DESC
             LIMIT 30`,
            [ownerId]
        );

        return res.status(200).json({
            success: true,
            data: {
                averageRating: Number(summary?.average_rating || 0),
                totalReviews: Number(summary?.total_reviews || 0),
                reviews
            }
        });
    } catch (error) {
        console.error("Get owner ratings error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to load owner equipment ratings"
        });
    }
};

export default {
    submitBookingRating,
    updateBookingRating,
    getEquipmentRatings,
    getOwnerRatings
};
