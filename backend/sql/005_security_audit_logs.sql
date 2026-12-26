CREATE TABLE IF NOT EXISTS security_audit_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NULL,
    actor_role VARCHAR(30) NULL,
    event_type VARCHAR(80) NOT NULL,
    severity ENUM('INFO', 'WARNING', 'ALERT') NOT NULL DEFAULT 'INFO',
    entity_type VARCHAR(50) NULL,
    entity_id INT NULL,
    ip_address VARCHAR(64) NULL,
    details VARCHAR(500) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_sec_event_time (event_type, created_at),
    INDEX idx_sec_user_time (user_id, created_at),
    INDEX idx_sec_ip_time (ip_address, created_at),
    CONSTRAINT fk_sec_audit_user
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE SET NULL
);
