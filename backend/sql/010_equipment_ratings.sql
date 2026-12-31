-- Migration 010: Five-Star Equipment Ratings & Performance Indexes
-- Safe idempotent migration (also executed via backend/scripts/migrateEquipmentRatings.js)

CREATE TABLE IF NOT EXISTS equipment_ratings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    booking_id INT NOT NULL,
    equipment_id INT NOT NULL,
    farmer_id INT NOT NULL,
    rating TINYINT NOT NULL,
    review_text TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_equipment_ratings_booking UNIQUE (booking_id),
    CONSTRAINT chk_equipment_ratings_range CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT fk_er_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
    CONSTRAINT fk_er_equipment FOREIGN KEY (equipment_id) REFERENCES equipment(id) ON DELETE CASCADE,
    CONSTRAINT fk_er_farmer FOREIGN KEY (farmer_id) REFERENCES farmers(id) ON DELETE CASCADE,
    INDEX idx_equipment_ratings_eq_created (equipment_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
