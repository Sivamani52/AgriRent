import { isValidCoordinatePair } from "../services/areaAdminAllocationService.js";
import { parsePositiveInt } from "./responseHelper.js";

const PIN_REGEX = /^\d{6}$/;

/**
 * Resolves and validates mandatory user location from either:
 *   Method A: Valid existing location_id (lookup from locations table)
 *   Method B: GPS + reverse-geocoded or manually entered address fields
 *             (state, district, mandal, village, pin_code [+ optional latitude, longitude])
 * Creates a clean locations row when valid manual/GPS fields do not yet match an existing row.
 */
export async function resolveOrCreateMandatoryLocation(
    {
        location_id,
        state,
        district,
        mandal,
        village,
        pin_code,
        latitude,
        longitude,
        location_source
    },
    connection
) {
    const hasLat = latitude !== undefined && latitude !== null && latitude !== "";
    const hasLng = longitude !== undefined && longitude !== null && longitude !== "";

    if (hasLat !== hasLng) {
        return {
            errorStatus: 400,
            errorMessage: "Both latitude and longitude must be provided together"
        };
    }

    if (hasLat && !isValidCoordinatePair(latitude, longitude)) {
        return {
            errorStatus: 400,
            errorMessage: "Invalid GPS coordinates (latitude/longitude out of range)"
        };
    }

    const normalizedLat = hasLat ? Number(Number(latitude).toFixed(7)) : null;
    const normalizedLng = hasLng ? Number(Number(longitude).toFixed(7)) : null;

    const cleanState = state !== undefined && state !== null ? String(state).trim().slice(0, 100) : "";
    const cleanDistrict = district !== undefined && district !== null ? String(district).trim().slice(0, 100) : "";
    const cleanMandal = mandal !== undefined && mandal !== null ? String(mandal).trim().slice(0, 100) : "";
    const cleanVillage = village !== undefined && village !== null ? String(village).trim().slice(0, 100) : "";
    const cleanPin = pin_code !== undefined && pin_code !== null ? String(pin_code).trim() : "";

    if (cleanPin && !PIN_REGEX.test(cleanPin)) {
        return {
            errorStatus: 400,
            errorMessage: "PIN code must be a valid 6-digit number"
        };
    }

    const geoSource =
        String(location_source || (hasLat ? "GPS" : "MANUAL")).toUpperCase() === "GPS" && hasLat
            ? "GPS"
            : "MANUAL";

    // Path A: Existing location_id provided
    if (location_id !== undefined && location_id !== null && location_id !== "") {
        const parsedId = parsePositiveInt(location_id);
        if (!parsedId) {
            return { errorStatus: 400, errorMessage: "Invalid location_id" };
        }

        const { rows: locRows } = await connection.query(
            `SELECT id, state, district, mandal, panchayat, village, pin_code, latitude, longitude
             FROM locations WHERE id = $1 LIMIT 1`,
            [parsedId]
        );
        if (locRows.length === 0) {
            return { errorStatus: 404, errorMessage: "Selected location not found" };
        }

        const loc = locRows[0];
        return {
            locationId: loc.id,
            locationRow: loc,
            geoState: cleanState || loc.state,
            geoDistrict: cleanDistrict || loc.district,
            geoMandal: cleanMandal || loc.mandal,
            geoVillage: cleanVillage || loc.village,
            geoPinCode: cleanPin || loc.pin_code || null,
            latitude: normalizedLat,
            longitude: normalizedLng,
            geoSource
        };
    }

    // Path B: Manual / GPS address fields
    const hasAnyManual = Boolean(cleanState || cleanDistrict || cleanMandal || cleanVillage || cleanPin || hasLat);
    if (!hasAnyManual) {
        return {
            errorStatus: 400,
            errorMessage:
                "Location is required for registration. Provide a valid location_id or enter State, District, Mandal, Village, and 6-digit PIN code."
        };
    }

    if (!cleanState || !cleanDistrict || !cleanMandal || !cleanVillage || !cleanPin) {
        return {
            errorStatus: 400,
            errorMessage:
                "Incomplete location details. Please enter State, District, Mandal, Village/Town, and 6-digit PIN code (or select an existing location_id)."
        };
    }

    // Match existing location row case-insensitively
    const { rows: existingLoc } = await connection.query(
        `SELECT id, state, district, mandal, panchayat, village, pin_code, latitude, longitude
         FROM locations
         WHERE LOWER(state) = LOWER($1)
           AND LOWER(district) = LOWER($2)
           AND LOWER(mandal) = LOWER($3)
           AND LOWER(village) = LOWER($4)
         LIMIT 1`,
        [cleanState, cleanDistrict, cleanMandal, cleanVillage]
    );

    if (existingLoc.length > 0) {
        const loc = existingLoc[0];
        return {
            locationId: loc.id,
            locationRow: loc,
            geoState: cleanState,
            geoDistrict: cleanDistrict,
            geoMandal: cleanMandal,
            geoVillage: cleanVillage,
            geoPinCode: cleanPin,
            latitude: normalizedLat,
            longitude: normalizedLng,
            geoSource
        };
    }

    // Create a clean real location row for this validated address
    const insLoc = await connection.query(
        `INSERT INTO locations (state, district, mandal, panchayat, village, pin_code, latitude, longitude)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [
            cleanState,
            cleanDistrict,
            cleanMandal,
            cleanVillage,
            cleanVillage,
            cleanPin,
            normalizedLat,
            normalizedLng
        ]
    );
    const insertedId = insLoc.rows[0].id;

    const newLoc = {
        id: insertedId,
        state: cleanState,
        district: cleanDistrict,
        mandal: cleanMandal,
        panchayat: cleanVillage,
        village: cleanVillage,
        pin_code: cleanPin,
        latitude: normalizedLat,
        longitude: normalizedLng
    };

    return {
        locationId: insertedId,
        locationRow: newLoc,
        geoState: cleanState,
        geoDistrict: cleanDistrict,
        geoMandal: cleanMandal,
        geoVillage: cleanVillage,
        geoPinCode: cleanPin,
        latitude: normalizedLat,
        longitude: normalizedLng,
        geoSource
    };
}
