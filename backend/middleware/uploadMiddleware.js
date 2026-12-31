import multer from "multer";

const storage = multer.memoryStorage();

// Allowed MIME types for media (images and videos only)
const mediaMimeTypes = [
    "image/jpeg",
    "image/png",
    "image/jpg",
    "image/webp",
    "video/mp4",
    "video/webm"
];

// Allowed MIME types for evidence and documentation (images, videos, and PDFs)
const documentMimeTypes = [
    ...mediaMimeTypes,
    "application/pdf"
];

const createValidationError = (message) => {
    const err = new Error(message);
    err.statusCode = 400;
    err.expose = true;
    return err;
};

const mediaFileFilter = (req, file, cb) => {
    if (mediaMimeTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(createValidationError("Only JPG, JPEG, PNG, WEBP, MP4, and WEBM media files are allowed"), false);
    }
};

const documentFileFilter = (req, file, cb) => {
    if (documentMimeTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(createValidationError("Only JPG, JPEG, PNG, WEBP, MP4, WEBM, and PDF files are allowed"), false);
    }
};

export const uploadMedia = multer({
    storage,
    fileFilter: mediaFileFilter,
    limits: {
        fileSize: 50 * 1024 * 1024 // 50MB
    }
});

export const uploadDocument = multer({
    storage,
    fileFilter: documentFileFilter,
    limits: {
        fileSize: 50 * 1024 * 1024 // 50MB
    }
});

const profileImageMimeTypes = [
    "image/jpeg",
    "image/png",
    "image/jpg",
    "image/webp"
];

const profileImageFilter = (req, file, cb) => {
    if (profileImageMimeTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(createValidationError("Only JPG, JPEG, PNG, and WEBP image files are allowed for profile pictures"), false);
    }
};

export const uploadProfileImage = multer({
    storage,
    fileFilter: profileImageFilter,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5MB
    }
});

// Default export uses media filter (image/video only) for equipment and inspection media
export default uploadMedia;
