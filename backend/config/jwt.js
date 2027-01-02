import jwt from "jsonwebtoken";

export const JWT_ALGORITHM = "HS256";

const PLACEHOLDER_MARKERS = [
    "replace_with",
    "your_jwt_secret",
    "changeme",
    "example_secret"
];

/**
 * Resolves and validates JWT_SECRET from process.env at runtime.
 * Never falls back to hardcoded defaults in runtime/production code.
 */
export const getJwtSecret = () => {
    const raw = process.env.JWT_SECRET;
    const secret = typeof raw === "string" ? raw.trim() : "";

    if (!secret) {
        throw new Error("JWT_SECRET is not configured");
    }

    const lower = secret.toLowerCase();
    if (PLACEHOLDER_MARKERS.some((marker) => lower.includes(marker))) {
        throw new Error("JWT_SECRET is not configured");
    }

    return secret;
};

/**
 * Resolves configured token TTL (default: 7d).
 */
export const getJwtExpiresIn = () => {
    const ttl = String(process.env.JWT_EXPIRES_IN || "").trim();
    return ttl || "7d";
};

/**
 * Signs a JWT token using the centralized JWT_SECRET and explicit HS256 algorithm.
 */
export const signJwt = (payload, options = {}) => {
    const secret = getJwtSecret();
    return jwt.sign(payload, secret, {
        algorithm: JWT_ALGORITHM,
        expiresIn: getJwtExpiresIn(),
        ...options
    });
};

/**
 * Verifies a JWT token strictly with HS256 against JWT_SECRET.
 * Distinguishes configuration errors ("JWT_SECRET is not configured") from token errors.
 */
export const verifyJwt = (token) => {
    const secret = getJwtSecret();
    return jwt.verify(token, secret, {
        algorithms: [JWT_ALGORITHM]
    });
};

/**
 * Attempts Bearer JWT verification for public endpoints that optionally enrich responses.
 * Returns decoded payload or null cleanly without throwing.
 */
export const verifyJwtOptional = (token) => {
    if (!token) return null;
    try {
        return verifyJwt(token);
    } catch {
        return null;
    }
};

/**
 * Validates required backend environment configuration during startup without logging secret values.
 */
export const validateRuntimeEnv = ({ exitOnFailure = false } = {}) => {
    const missing = [];
    const warnings = [];
    const isProd = String(process.env.NODE_ENV || "").toLowerCase() === "production";

    if (!String(process.env.DATABASE_URL || "").trim()) {
        missing.push("DATABASE_URL");
    }

    let jwtSecret = "";
    try {
        jwtSecret = getJwtSecret();
    } catch {
        missing.push("JWT_SECRET");
    }

    if (jwtSecret && jwtSecret.length < 32) {
        warnings.push(
            `JWT_SECRET length is ${jwtSecret.length} chars; use at least 32+ random characters (64+ recommended) in production.`
        );
    }

    const corsRaw = String(process.env.CORS_ORIGINS || "").trim();
    if (isProd && !corsRaw) {
        warnings.push(
            "CORS_ORIGINS is unset in production; set it to your deployed frontend origin(s), e.g. https://agrirent-gules.vercel.app"
        );
    } else if (corsRaw.split(",").map((s) => s.trim()).includes("*")) {
        warnings.push("CORS_ORIGINS uses wildcard '*'; specify explicit frontend origin URLs instead.");
    }

    const hasCloudinary =
        Boolean(String(process.env.CLOUDINARY_CLOUD_NAME || "").trim()) &&
        Boolean(String(process.env.CLOUDINARY_API_KEY || "").trim()) &&
        Boolean(String(process.env.CLOUDINARY_API_SECRET || "").trim());
    if (!hasCloudinary) {
        warnings.push("Cloudinary credentials (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) are incomplete.");
    }

    if (!String(process.env.BREVO_API_KEY || process.env.brevo_key || "").trim()) {
        warnings.push("BREVO_API_KEY is not set; email OTPs and notifications cannot be dispatched externally.");
    }

    for (const warn of warnings) {
        console.warn(`⚠️ [CONFIG WARN] ${warn}`);
    }

    const ok = missing.length === 0;
    if (!ok) {
        console.error(
            `❌ [FATAL CONFIG ERROR] Missing or invalid required environment variable(s): ${missing.join(", ")}. ` +
            `Configure them in Render -> Environment (or backend/.env locally) before starting the server.`
        );
        if (exitOnFailure) {
            process.exit(1);
        }
    }

    return { ok, missing, warnings };
};
