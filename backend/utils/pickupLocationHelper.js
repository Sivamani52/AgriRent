const PIN_REGEX = /^\d{6}$/;

function cleanOptStr(val, maxLen = 100) {
    if (val === undefined || val === null) return null;
    const trimmed = String(val).trim();
    return trimmed ? trimmed.slice(0, maxLen) : null;
}

/**
 * Validates and normalizes equipment pickup location fields against optional regional fallback row.
 */
export function validateAndNormalizePickupInput(body = {}, fallbackLoc = null) {
    const {
        pickup_address,
        pickup_village,
        pickup_mandal,
        pickup_district,
        pickup_pin_code,
        pickup_latitude,
        pickup_longitude,
        pickup_location_source
    } = body;

    let normalizedAddress = null;
    if (pickup_address !== undefined && pickup_address !== null && String(pickup_address).trim() !== "") {
        const trimmed = String(pickup_address).trim();
        if (trimmed.length < 3 || trimmed.length > 300) {
            return { error: "Pickup address must be between 3 and 300 characters" };
        }
        normalizedAddress = trimmed;
    } else if (fallbackLoc) {
        const parts = [fallbackLoc.village, fallbackLoc.mandal, fallbackLoc.district].filter(Boolean);
        normalizedAddress = parts.length > 0 ? `${parts.join(", ")} Equipment Collection Point` : null;
    }

    let normalizedPin = null;
    if (pickup_pin_code !== undefined && pickup_pin_code !== null && String(pickup_pin_code).trim() !== "") {
        const trimmedPin = String(pickup_pin_code).trim();
        if (!PIN_REGEX.test(trimmedPin)) {
            return { error: "Pickup PIN code must be a valid 6-digit number" };
        }
        normalizedPin = trimmedPin;
    } else if (fallbackLoc?.pin_code && PIN_REGEX.test(String(fallbackLoc.pin_code).trim())) {
        normalizedPin = String(fallbackLoc.pin_code).trim();
    }

    const hasLat = pickup_latitude !== undefined && pickup_latitude !== null && String(pickup_latitude).trim() !== "";
    const hasLng = pickup_longitude !== undefined && pickup_longitude !== null && String(pickup_longitude).trim() !== "";

    if (hasLat !== hasLng) {
        return { error: "Both pickup latitude and longitude must be provided together" };
    }

    let normalizedLat = null;
    let normalizedLng = null;

    if (hasLat && hasLng) {
        const latNum = Number(pickup_latitude);
        const lngNum = Number(pickup_longitude);
        if (!Number.isFinite(latNum) || latNum < -90 || latNum > 90) {
            return { error: "Pickup latitude must be a valid number between -90 and 90" };
        }
        if (!Number.isFinite(lngNum) || lngNum < -180 || lngNum > 180) {
            return { error: "Pickup longitude must be a valid number between -180 and 180" };
        }
        normalizedLat = Number(latNum.toFixed(7));
        normalizedLng = Number(lngNum.toFixed(7));
    } else if (fallbackLoc?.latitude != null && fallbackLoc?.longitude != null) {
        normalizedLat = Number(fallbackLoc.latitude);
        normalizedLng = Number(fallbackLoc.longitude);
    }

    const normalizedVillage = cleanOptStr(pickup_village, 100) || fallbackLoc?.village || null;
    const normalizedMandal = cleanOptStr(pickup_mandal, 100) || fallbackLoc?.mandal || null;
    const normalizedDistrict = cleanOptStr(pickup_district, 100) || fallbackLoc?.district || null;

    const normalizedSource =
        String(pickup_location_source || "").toUpperCase() === "GPS" ? "GPS" : "MANUAL";

    return {
        error: null,
        data: {
            pickup_address: normalizedAddress,
            pickup_village: normalizedVillage,
            pickup_mandal: normalizedMandal,
            pickup_district: normalizedDistrict,
            pickup_pin_code: normalizedPin,
            pickup_latitude: normalizedLat,
            pickup_longitude: normalizedLng,
            pickup_location_source: normalizedSource
        }
    };
}

/**
 * Checks whether an equipment's pickup details meaningfully changed.
 */
export function hasPickupLocationChanged(prev = {}, next = {}) {
    const strEq = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
    const coordEq = (a, b) => {
        if (a === null || a === undefined || b === null || b === undefined) {
            return (a === null || a === undefined) && (b === null || b === undefined);
        }
        return Math.abs(Number(a) - Number(b)) < 0.00001;
    };

    return (
        !strEq(prev.pickup_address, next.pickup_address) ||
        !strEq(prev.pickup_village, next.pickup_village) ||
        !strEq(prev.pickup_mandal, next.pickup_mandal) ||
        !strEq(prev.pickup_district, next.pickup_district) ||
        !strEq(prev.pickup_pin_code, next.pickup_pin_code) ||
        !coordEq(prev.pickup_latitude, next.pickup_latitude) ||
        !coordEq(prev.pickup_longitude, next.pickup_longitude)
    );
}

/**
 * Enforces privacy rules on booking pickup details:
 * - Farmers see exact pickup address & coordinates ONLY after booking acceptance.
 * - Owners & authorized Admins see pickup details per role permissions.
 */
export function applyBookingPickupPrivacy(row, callerRole) {
    if (!row) return row;
    const clean = { ...row };
    const status = String(clean.status || "").toUpperCase();
    const isAcceptedOrLater = ["ACCEPTED", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "DISPUTED"].includes(status);

    if (callerRole === "FARMER" && !isAcceptedOrLater) {
        clean.pickup_address = null;
        clean.pickup_latitude = null;
        clean.pickup_longitude = null;
        clean.pickup_change_pending = false;
        clean.pending_pickup_address = null;
        clean.pending_pickup_village = null;
        clean.pending_pickup_mandal = null;
        clean.pending_pickup_district = null;
        clean.pending_pickup_pin_code = null;
        clean.pending_pickup_latitude = null;
        clean.pending_pickup_longitude = null;
        clean.pickup_hidden_until_accepted = true;
    } else {
        clean.pickup_change_pending = Boolean(clean.pickup_change_pending);
        clean.pickup_hidden_until_accepted = false;
    }
    return clean;
}
