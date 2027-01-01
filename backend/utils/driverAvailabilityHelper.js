import pool from "../db.js";

/**
 * Normalizes a date/array input of unavailable dates ('YYYY-MM-DD') into sorted unique ISO date strings.
 */
export function normalizeUnavailableDates(input) {
    if (!input) return [];
    let items = input;
    if (typeof input === "string") {
        const trimmed = input.trim();
        if (!trimmed) return [];
        try {
            const parsed = JSON.parse(trimmed);
            items = Array.isArray(parsed) ? parsed : trimmed.split(",");
        } catch {
            items = trimmed.split(",");
        }
    }
    if (!Array.isArray(items)) return [];

    const set = new Set();
    for (const raw of items) {
        const str = String(raw || "").trim().slice(0, 10);
        if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
            set.add(str);
        }
    }
    return Array.from(set).sort();
}

/**
 * Enumerates YYYY-MM-DD calendar dates spanned by [startDate, endDate).
 * Guards against absurd spans with a max 366-day cap.
 */
export function enumerateDateSpan(startInput, endInput) {
    const start = new Date(startInput);
    const end = new Date(endInput);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return [];

    const cur = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
    const endDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
    const dates = [];
    let guard = 0;

    while (cur < endDay && guard < 366) {
        dates.push(cur.toISOString().slice(0, 10));
        cur.setUTCDate(cur.getUTCDate() + 1);
        guard += 1;
    }
    if (dates.length === 0) {
        dates.push(cur.toISOString().slice(0, 10));
    }
    return dates;
}

/**
 * Calculates itemized equipment rental + optional driver charge + 20% advance split cleanly.
 */
export function calculateBookingPriceBreakdown({
    pricePerDay,
    startDate,
    endDate,
    includeDriver = false,
    driverCharge = 0,
    driverChargeType = "PER_DAY"
}) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const msPerDay = 1000 * 60 * 60 * 24;
    const rentalDays = Math.max(1, Math.ceil((end - start) / msPerDay));

    const safeDailyPrice = Number(Number(pricePerDay || 0).toFixed(2));
    const equipmentRentalAmount = Number((rentalDays * safeDailyPrice).toFixed(2));

    const safeDriverRate = Number(Number(driverCharge || 0).toFixed(2));
    const safeDriverType = String(driverChargeType || "PER_DAY").toUpperCase() === "PER_BOOKING"
        ? "PER_BOOKING"
        : "PER_DAY";

    const driverChargeAmount = includeDriver
        ? safeDriverType === "PER_BOOKING"
            ? safeDriverRate
            : Number((rentalDays * safeDriverRate).toFixed(2))
        : 0;

    const totalAmount = Number((equipmentRentalAmount + driverChargeAmount).toFixed(2));
    const advanceAmount = Number((totalAmount * 0.2).toFixed(2));
    const remainingAmount = Number((totalAmount - advanceAmount).toFixed(2));

    return {
        rentalDays,
        pricePerDay: safeDailyPrice,
        equipmentRentalAmount,
        driverChargeAmount,
        driverChargeRate: safeDriverRate,
        driverChargeType: safeDriverType,
        totalAmount,
        advanceAmount,
        remainingAmount
    };
}

/**
 * Checks whether an owner-provided driver is configured and genuinely available for [startDate, endDate).
 * When called with a transaction `connection` and `forUpdate = true`, acquires row locks to serialize
 * concurrent bookings on the owner's driver pool so no two confirmed bookings use the same driver on overlapping dates.
 */
export async function checkDriverAvailabilityForDates({
    equipmentRow,
    startDate,
    endDate,
    excludeBookingId = null,
    connection = null,
    forUpdate = false
}) {
    const db = connection || pool;

    if (!equipmentRow || !equipmentRow.driver_service_available) {
        return {
            provided: false,
            available: false,
            reasonCode: "NOT_PROVIDED",
            message: "Driver service is not provided by this Owner.",
            driverChargeAmount: 0,
            driverChargeRate: 0,
            driverChargeType: "PER_DAY",
            availableDriversCount: 0,
            candidateDriver: null
        };
    }

    const driverRate = Number(equipmentRow.driver_charge || 0);
    const driverType = String(equipmentRow.driver_charge_type || "PER_DAY").toUpperCase() === "PER_BOOKING"
        ? "PER_BOOKING"
        : "PER_DAY";

    const requestedDates = enumerateDateSpan(startDate, endDate);
    const equipmentUnavailable = new Set(normalizeUnavailableDates(equipmentRow.driver_unavailable_dates));
    const blockedByEquipmentDates = requestedDates.some((d) => equipmentUnavailable.has(d));

    if (blockedByEquipmentDates) {
        return {
            provided: true,
            available: false,
            reasonCode: "NO_DRIVER_AVAILABLE",
            message: "No driver available for these dates.",
            driverChargeAmount: 0,
            driverChargeRate: driverRate,
            driverChargeType: driverType,
            availableDriversCount: 0,
            candidateDriver: null
        };
    }

    const lockSuffix = forUpdate ? " FOR UPDATE" : "";

    // Load owner's configured drivers (ordered deterministically)
    const driversRes = await db.query(
        `SELECT id, driver_label, experience_summary, driver_phone_masked, unavailable_dates
         FROM owner_drivers
         WHERE owner_id = $1 AND is_active = TRUE
         ORDER BY id ASC${lockSuffix}`,
        [equipmentRow.owner_id]
    );
    const driverRows = driversRes.rows;

    // Load overlapping active driver bookings across this owner's equipment fleet
    // ACCEPTED, CONFIRMED, IN_PROGRESS hold a driver commitment so double-booking is prevented.
    const overlapParams = [equipmentRow.owner_id, endDate, startDate];
    let excludeSql = "";
    if (excludeBookingId) {
        excludeSql = " AND b.id != $4";
        overlapParams.push(Number(excludeBookingId));
    }

    const overlapRes = await db.query(
        `SELECT b.id, b.assigned_driver_id, b.status
         FROM bookings b
         JOIN equipment eq ON eq.id = b.equipment_id
         WHERE eq.owner_id = $1
           AND b.booking_type = 'EQUIPMENT_WITH_DRIVER'
           AND b.driver_assignment_status != 'UNAVAILABLE_AFTER_BOOKING'
           AND b.status IN ('ACCEPTED', 'CONFIRMED', 'IN_PROGRESS')
           AND b.start_date < $2
           AND b.end_date > $3${excludeSql}${lockSuffix}`,
        overlapParams
    );
    const overlappingDriverBookings = overlapRes.rows;

    const start = new Date(startDate);
    const end = new Date(endDate);
    const rentalDays = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)));
    const driverChargeAmount = driverType === "PER_BOOKING"
        ? Number(driverRate.toFixed(2))
        : Number((driverRate * rentalDays).toFixed(2));

    const busyDriverIds = new Set(
        overlappingDriverBookings
            .map((b) => b.assigned_driver_id)
            .filter(Boolean)
            .map(Number)
    );
    const unassignedActiveCount = overlappingDriverBookings.filter((b) => !b.assigned_driver_id).length;

    let eligibleDrivers = driverRows.filter((d) => {
        if (busyDriverIds.has(Number(d.id))) return false;
        const dUnavailable = new Set(normalizeUnavailableDates(d.unavailable_dates));
        return !requestedDates.some((day) => dUnavailable.has(day));
    });

    const configuredPoolSize = Math.max(driverRows.length, Number(equipmentRow.driver_count || 1));

    // If owner toggled Driver Service without creating named driver rows yet, treat virtual capacity as driver_count
    if (driverRows.length === 0) {
        const remainingVirtualSlots = configuredPoolSize - overlappingDriverBookings.length;
        if (remainingVirtualSlots <= 0) {
            return {
                provided: true,
                available: false,
                reasonCode: "NO_DRIVER_AVAILABLE",
                message: "No driver available for these dates.",
                driverChargeAmount: 0,
                driverChargeRate: driverRate,
                driverChargeType: driverType,
                availableDriversCount: 0,
                candidateDriver: null
            };
        }
        return {
            provided: true,
            available: true,
            reasonCode: null,
            message: "Driver Available.",
            driverChargeAmount,
            driverChargeRate: driverRate,
            driverChargeType: driverType,
            availableDriversCount: remainingVirtualSlots,
            candidateDriver: null // Will auto-provision default operator slot upon owner acceptance
        };
    }

    // Named driver pool: check if enough unblocked & unbooked drivers remain
    const effectiveFreeCount = Math.max(0, eligibleDrivers.length - unassignedActiveCount);
    if (effectiveFreeCount <= 0 || eligibleDrivers.length === 0) {
        return {
            provided: true,
            available: false,
            reasonCode: "NO_DRIVER_AVAILABLE",
            message: "No driver available for these dates.",
            driverChargeAmount: 0,
            driverChargeRate: driverRate,
            driverChargeType: driverType,
            availableDriversCount: 0,
            candidateDriver: null
        };
    }

    return {
        provided: true,
        available: true,
        reasonCode: null,
        message: "Driver Available.",
        driverChargeAmount,
        driverChargeRate: driverRate,
        driverChargeType: driverType,
        availableDriversCount: effectiveFreeCount,
        candidateDriver: eligibleDrivers[0]
    };
}
