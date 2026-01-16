require('dotenv').config();
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
    user: process.env.DB_USER || 'root',
    host: process.env.DB_HOST || 'localhost',
    password: process.env.DB_PASSWORD || '',
    port: process.env.DB_PORT || 3306,
    multipleStatements: true
});

const schemaSQL = `
-- Create database if it doesn't exist
CREATE DATABASE IF NOT EXISTS pacific_uni;
USE pacific_uni;

-- 1. SYSTEM SETTINGS
CREATE TABLE IF NOT EXISTS system_settings (
    id INT PRIMARY KEY DEFAULT 1,
    application_start_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    application_end_date TIMESTAMP DEFAULT (CURRENT_TIMESTAMP + INTERVAL 30 DAY),
    merit_publish_date TIMESTAMP DEFAULT (CURRENT_TIMESTAMP + INTERVAL 40 DAY),
    allocation_start_date TIMESTAMP DEFAULT (CURRENT_TIMESTAMP + INTERVAL 45 DAY),
    enable_email_notifications BOOLEAN DEFAULT TRUE,
    auto_seat_allocation BOOLEAN DEFAULT FALSE,
    auto_doc_verification BOOLEAN DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
INSERT IGNORE INTO system_settings (id) VALUES (1);

-- 2. AUDIT LOGS
CREATE TABLE IF NOT EXISTS system_audit_logs (
    log_id INT AUTO_INCREMENT PRIMARY KEY,
    actor_id INT,
    action_type VARCHAR(100),
    target_entity VARCHAR(100),
    old_value JSON,
    new_value JSON,
    ip_address VARCHAR(45),
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. DEPARTMENT SEATS (If not exists)
CREATE TABLE IF NOT EXISTS department_seats (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    total_seats INT DEFAULT 60,
    occupied_count INT DEFAULT 0
);
-- Seed Depts
INSERT IGNORE INTO department_seats (name, total_seats, occupied_count)
VALUES 
    ('Computer Science', 120, 85),
    ('Mechanical', 60, 20),
    ('Civil', 60, 15),
    ('Electrical', 60, 25);

-- 4. APPLICANTS (Ensure table exists for dashboard queries)
CREATE TABLE IF NOT EXISTS applicants (
    id INT AUTO_INCREMENT PRIMARY KEY,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    email VARCHAR(150),
    status VARCHAR(50) DEFAULT 'SUBMITTED',
    doc_status VARCHAR(50) DEFAULT 'PENDING',
    department VARCHAR(100)
);
`;

async function runMigration() {
    try {
        console.log("🔌 Connecting to DB...");
        await pool.query(schemaSQL);
        console.log("✅ Schema Migration Success!");
        await pool.end();
        process.exit(0);
    } catch (err) {
        console.error("❌ Migration Failed:");
        console.error("Error Message:", err.message);
        console.error("Error Code:", err.code);
        console.error("Full Error:", err);
        await pool.end();
        process.exit(1);
    }
}

runMigration();
