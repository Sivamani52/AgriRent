import pool from "../db.js";
import { parsePositiveInt } from "../utils/responseHelper.js";

const PIN_REGEX = /^\d{6}$/;

function validateLocationGeo(pin_code, latitude, longitude) {
    let cleanPin;
    if (pin_code !== undefined) {
        const p = pin_code === null ? "" : String(pin_code).trim();
        if (p && !PIN_REGEX.test(p)) {
            return { error: "PIN code must be a valid 6-digit number" };
        }
        cleanPin = p || null;
    }

    const hasLat = latitude !== undefined && latitude !== null && latitude !== "";
    const hasLng = longitude !== undefined && longitude !== null && longitude !== "";

    if (hasLat !== hasLng) {
        return { error: "Both latitude and longitude must be provided together" };
    }

    let cleanLat;
    let cleanLng;
    if (latitude !== undefined || longitude !== undefined) {
        if (!hasLat && !hasLng) {
            cleanLat = null;
            cleanLng = null;
        } else {
            const lat = Number(latitude);
            const lng = Number(longitude);
            if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
                return { error: "Latitude must be a valid number between -90 and 90" };
            }
            if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
                return { error: "Longitude must be a valid number between -180 and 180" };
            }
            cleanLat = Number(lat.toFixed(7));
            cleanLng = Number(lng.toFixed(7));
        }
    }

    return { cleanPin, cleanLat, cleanLng };
}

/**
 * List locations with optional hierarchical filters and pagination.
 * GET /api/locations
 * Access: Public (used by registration, equipment filters, and dashboards)
 */
export const getLocations = async (req, res) => {
    try {
        const { state, district, mandal, panchayat, village, search, page, limit } = req.query;

        let whereSql = " WHERE 1=1";
        const values = [];

        if (state && state.trim()) {
            values.push(state.trim());
            whereSql += ` AND LOWER(state) = LOWER($${values.length})`;
        }
        if (district && district.trim()) {
            values.push(district.trim());
            whereSql += ` AND LOWER(district) = LOWER($${values.length})`;
        }
        if (mandal && mandal.trim()) {
            values.push(mandal.trim());
            whereSql += ` AND LOWER(mandal) = LOWER($${values.length})`;
        }
        if (panchayat && panchayat.trim()) {
            values.push(panchayat.trim());
            whereSql += ` AND LOWER(panchayat) = LOWER($${values.length})`;
        }
        if (village && village.trim()) {
            values.push(village.trim());
            whereSql += ` AND LOWER(village) = LOWER($${values.length})`;
        }
        if (search && search.trim()) {
            const pattern = `%${search.trim()}%`;
            values.push(pattern);
            const p = values.length;
            whereSql += ` AND (state ILIKE $${p} OR district ILIKE $${p} OR mandal ILIKE $${p} OR panchayat ILIKE $${p} OR village ILIKE $${p} OR pin_code ILIKE $${p})`;
        }

        const pageNum = Math.max(Number(page) || 1, 1);
        const limitNum = Math.min(Math.max(Number(limit) || 50, 1), 200);
        const offset = (pageNum - 1) * limitNum;

        const { rows: countRows } = await pool.query(
            `SELECT COUNT(*)::int AS total FROM locations${whereSql}`,
            values
        );
        const total = countRows[0].total;

        const { rows: locations } = await pool.query(
            `SELECT id, state, district, mandal, panchayat, village, pin_code, latitude, longitude, created_at
             FROM locations${whereSql}
             ORDER BY state ASC, district ASC, mandal ASC, village ASC
             LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
            [...values, limitNum, offset]
        );

        return res.status(200).json({
            success: true,
            message: "Locations fetched successfully",
            count: locations.length,
            pagination: {
                page: pageNum,
                limit: limitNum,
                total,
                totalPages: Math.ceil(total / limitNum) || 1
            },
            data: locations
        });
    } catch (error) {
        console.error("Get locations error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch locations"
        });
    }
};

/**
 * Get single location by ID.
 * GET /api/locations/:locationId
 */
export const getLocationById = async (req, res) => {
    try {
        const locationId = parsePositiveInt(req.params.locationId);
        if (!locationId) {
            return res.status(400).json({
                success: false,
                message: "Invalid location ID"
            });
        }

        const { rows } = await pool.query(
            "SELECT id, state, district, mandal, panchayat, village, pin_code, latitude, longitude, created_at FROM locations WHERE id = $1",
            [locationId]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Location not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Location fetched successfully",
            data: rows[0]
        });
    } catch (error) {
        console.error("Get location by ID error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch location"
        });
    }
};

/**
 * Create a new location.
 * POST /api/locations
 * Access: SUPER_ADMIN only
 */
export const createLocation = async (req, res) => {
    try {
        const { state, district, mandal, panchayat, village, pin_code, latitude, longitude } = req.body;

        const fields = { state, district, mandal, panchayat, village };
        for (const [key, val] of Object.entries(fields)) {
            if (!val || typeof val !== "string" || !val.trim()) {
                return res.status(400).json({
                    success: false,
                    message: `${key} is required`
                });
            }
            if (val.trim().length > 100) {
                return res.status(400).json({
                    success: false,
                    message: `${key} must not exceed 100 characters`
                });
            }
        }

        const geo = validateLocationGeo(pin_code, latitude, longitude);
        if (geo.error) {
            return res.status(400).json({ success: false, message: geo.error });
        }

        const cleanState = state.trim();
        const cleanDistrict = district.trim();
        const cleanMandal = mandal.trim();
        const cleanPanchayat = panchayat.trim();
        const cleanVillage = village.trim();

        const { rows: existing } = await pool.query(
            `SELECT id FROM locations
             WHERE LOWER(state) = LOWER($1) AND LOWER(district) = LOWER($2)
               AND LOWER(mandal) = LOWER($3) AND LOWER(panchayat) = LOWER($4)
               AND LOWER(village) = LOWER($5)`,
            [cleanState, cleanDistrict, cleanMandal, cleanPanchayat, cleanVillage]
        );

        if (existing.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Location already exists"
            });
        }

        const result = await pool.query(
            `INSERT INTO locations (state, district, mandal, panchayat, village, pin_code, latitude, longitude)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING id`,
            [cleanState, cleanDistrict, cleanMandal, cleanPanchayat, cleanVillage, geo.cleanPin ?? null, geo.cleanLat ?? null, geo.cleanLng ?? null]
        );

        return res.status(201).json({
            success: true,
            message: "Location created successfully",
            data: {
                id: result.rows[0].id,
                state: cleanState,
                district: cleanDistrict,
                mandal: cleanMandal,
                panchayat: cleanPanchayat,
                village: cleanVillage,
                pin_code: geo.cleanPin ?? null,
                latitude: geo.cleanLat ?? null,
                longitude: geo.cleanLng ?? null
            }
        });
    } catch (error) {
        console.error("Create location error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to create location"
        });
    }
};

/**
 * Update a location.
 * PUT /api/locations/:locationId
 * Access: SUPER_ADMIN only
 */
export const updateLocation = async (req, res) => {
    try {
        const locationId = parsePositiveInt(req.params.locationId);
        if (!locationId) {
            return res.status(400).json({
                success: false,
                message: "Invalid location ID"
            });
        }

        const { rows: existingRows } = await pool.query(
            "SELECT * FROM locations WHERE id = $1",
            [locationId]
        );
        if (existingRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Location not found"
            });
        }

        const current = existingRows[0];
        const { state, district, mandal, panchayat, village, pin_code, latitude, longitude } = req.body;

        if (
            state === undefined &&
            district === undefined &&
            mandal === undefined &&
            panchayat === undefined &&
            village === undefined &&
            pin_code === undefined &&
            latitude === undefined &&
            longitude === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "At least one location field is required"
            });
        }

        const geo = validateLocationGeo(
            pin_code !== undefined ? pin_code : current.pin_code,
            latitude !== undefined ? latitude : current.latitude,
            longitude !== undefined ? longitude : current.longitude
        );
        if (geo.error) {
            return res.status(400).json({ success: false, message: geo.error });
        }

        const next = {
            state: state !== undefined ? String(state).trim() : current.state,
            district: district !== undefined ? String(district).trim() : current.district,
            mandal: mandal !== undefined ? String(mandal).trim() : current.mandal,
            panchayat: panchayat !== undefined ? String(panchayat).trim() : current.panchayat,
            village: village !== undefined ? String(village).trim() : current.village,
            pin_code: geo.cleanPin ?? null,
            latitude: geo.cleanLat ?? null,
            longitude: geo.cleanLng ?? null
        };

        for (const [key, val] of Object.entries({
            state: next.state,
            district: next.district,
            mandal: next.mandal,
            panchayat: next.panchayat,
            village: next.village
        })) {
            if (!val || val.length > 100) {
                return res.status(400).json({
                    success: false,
                    message: `${key} must be between 1 and 100 characters`
                });
            }
        }

        const { rows: duplicate } = await pool.query(
            `SELECT id FROM locations
             WHERE LOWER(state) = LOWER($1) AND LOWER(district) = LOWER($2)
               AND LOWER(mandal) = LOWER($3) AND LOWER(panchayat) = LOWER($4)
               AND LOWER(village) = LOWER($5) AND id != $6`,
            [next.state, next.district, next.mandal, next.panchayat, next.village, locationId]
        );

        if (duplicate.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Another location with these details already exists"
            });
        }

        await pool.query(
            `UPDATE locations
             SET state = $1, district = $2, mandal = $3, panchayat = $4, village = $5, pin_code = $6, latitude = $7, longitude = $8
             WHERE id = $9`,
            [next.state, next.district, next.mandal, next.panchayat, next.village, next.pin_code, next.latitude, next.longitude, locationId]
        );

        return res.status(200).json({
            success: true,
            message: "Location updated successfully",
            data: {
                id: locationId,
                ...next
            }
        });
    } catch (error) {
        console.error("Update location error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to update location"
        });
    }
};

/**
 * Delete a location if unreferenced.
 * DELETE /api/locations/:locationId
 * Access: SUPER_ADMIN only
 */
export const deleteLocation = async (req, res) => {
    try {
        const locationId = parsePositiveInt(req.params.locationId);
        if (!locationId) {
            return res.status(400).json({
                success: false,
                message: "Invalid location ID"
            });
        }

        const { rows } = await pool.query("SELECT id FROM locations WHERE id = $1", [locationId]);
        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Location not found"
            });
        }

        const { rows: refs } = await pool.query(
            `SELECT
                (SELECT COUNT(*)::int FROM area_admins WHERE location_id = $1) AS admin_refs,
                (SELECT COUNT(*)::int FROM owners WHERE location_id = $1) AS owner_refs,
                (SELECT COUNT(*)::int FROM farmers WHERE location_id = $1) AS farmer_refs,
                (SELECT COUNT(*)::int FROM equipment WHERE location_id = $1) AS equipment_refs`,
            [locationId]
        );

        const totalRefs =
            Number(refs[0].admin_refs) +
            Number(refs[0].owner_refs) +
            Number(refs[0].farmer_refs) +
            Number(refs[0].equipment_refs);

        if (totalRefs > 0) {
            return res.status(409).json({
                success: false,
                message: "Cannot delete location because it is assigned to existing users or equipment"
            });
        }

        await pool.query("DELETE FROM locations WHERE id = $1", [locationId]);

        return res.status(200).json({
            success: true,
            message: "Location deleted successfully",
            data: { locationId }
        });
    } catch (error) {
        console.error("Delete location error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete location"
        });
    }
};

/**
 * Reverse-geocode GPS coordinates to verified administrative fields via OpenStreetMap Nominatim.
 * Never invents missing fields. Always returns coordinates cleanly even if lookup is unavailable.
 * GET /api/locations/reverse-geocode?lat=...&lng=...
 */
export const reverseGeocodeCoordinates = async (req, res) => {
    try {
        const lat = Number(req.query.lat);
        const lng = Number(req.query.lng);

        if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180 || (lat === 0 && lng === 0)) {
            return res.status(400).json({
                success: false,
                message: "Valid latitude (-90..90) and longitude (-180..180) are required"
            });
        }

        const cleanLat = Number(lat.toFixed(7));
        const cleanLng = Number(lng.toFixed(7));

        let detected = false;
        let state = null;
        let district = null;
        let mandal = null;
        let village = null;
        let pin_code = null;
        let formatted_address = null;

        try {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 4500);
            const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(cleanLat)}&lon=${encodeURIComponent(cleanLng)}`;
            const resp = await fetch(url, {
                headers: {
                    "User-Agent": "AgriRent-Platform/1.0 (Agricultural Equipment Rental Verification)"
                },
                signal: ctrl.signal
            });
            clearTimeout(timer);

            if (resp.ok) {
                const geo = await resp.json();
                const addr = geo?.address || {};
                state = addr.state || null;
                district = addr.state_district || addr.district || addr.city || null;
                mandal = addr.county || addr.subdistrict || addr.town || null;
                village = addr.village || addr.hamlet || addr.suburb || addr.neighbourhood || null;
                const rawPin = addr.postcode ? String(addr.postcode).trim() : "";
                pin_code = /^\d{6}$/.test(rawPin) ? rawPin : null;
                formatted_address = geo?.display_name ? String(geo.display_name).slice(0, 280) : null;
                detected = Boolean(state || district || mandal || village || pin_code || formatted_address);
            }
        } catch {
            // Gracefully return coordinates with detected=false so user can confirm/fill manually
        }

        return res.status(200).json({
            success: true,
            data: {
                latitude: cleanLat,
                longitude: cleanLng,
                detected,
                state,
                district,
                mandal,
                village,
                pin_code,
                formatted_address
            }
        });
    } catch (error) {
        console.error("Reverse geocode error:", error.message || error);
        return res.status(500).json({
            success: false,
            message: "Failed to reverse geocode coordinates"
        });
    }
};


