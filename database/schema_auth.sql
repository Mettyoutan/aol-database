-- Authentication Schema (Separate from 21-table 3NF core schema)
-- See docs/adr/0002-authentication-schema-and-security.md
-- Engine: InnoDB | Charset: utf8mb4

USE logistics_db;

CREATE TABLE IF NOT EXISTS users (
    user_id       INT AUTO_INCREMENT PRIMARY KEY,
    username      VARCHAR(50) NOT NULL UNIQUE,
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role          ENUM('user', 'admin') NOT NULL DEFAULT 'user',
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS saved_searches (
    search_id         INT AUTO_INCREMENT PRIMARY KEY,
    user_id           INT NOT NULL,
    label             VARCHAR(120) NULL,
    origin_unlocode   VARCHAR(10) NULL,
    destination_query VARCHAR(150) NOT NULL,
    weight_kg         DOUBLE NOT NULL,
    length_cm         DOUBLE NULL,
    width_cm          DOUBLE NULL,
    height_cm         DOUBLE NULL,
    cargo_type        ENUM('regular', 'coldchain') NOT NULL DEFAULT 'regular',
    commodity_id      VARCHAR(10) NULL,
    transport_mode    VARCHAR(100) NULL,
    carrier_id        VARCHAR(10) NULL,
    created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_saved_searches_user_created (user_id, created_at),
    CONSTRAINT fk_saved_searches_user
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS calculation_history (
    history_id           INT AUTO_INCREMENT PRIMARY KEY,
    user_id              INT NOT NULL,
    origin_unlocode      VARCHAR(10) NULL,
    destination_query    VARCHAR(150) NOT NULL,
    weight_kg            DOUBLE NOT NULL,
    length_cm            DOUBLE NULL,
    width_cm             DOUBLE NULL,
    height_cm            DOUBLE NULL,
    cargo_type           ENUM('regular', 'coldchain') NOT NULL DEFAULT 'regular',
    commodity_id         VARCHAR(10) NULL,
    selected_record_id   VARCHAR(20) NULL,
    estimated_tariff_idr DOUBLE NULL,
    billable_weight_kg   DOUBLE NULL,
    result_count         INT NOT NULL DEFAULT 0,
    created_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_calc_history_user_created (user_id, created_at),
    CONSTRAINT fk_calc_history_user
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
