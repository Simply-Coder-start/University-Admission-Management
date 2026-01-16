-- Existing core tables (assumed to exist in DB based on prior modules)
-- users (id, full_name, email, role, password_hash)
-- departments (id, name, total_seats) or department_seats
-- applicants (id, status, dept_id, ...)

-- 1. SYSTEM SETTINGS (Singleton)
CREATE TABLE IF NOT EXISTS system_settings (
    id INT PRIMARY KEY DEFAULT 1,
    application_start_date TIMESTAMP NOT NULL DEFAULT NOW(),
    application_end_date TIMESTAMP NOT NULL DEFAULT (NOW() + interval '30 days'),
    merit_publish_date TIMESTAMP NOT NULL DEFAULT (NOW() + interval '40 days'),
    allocation_start_date TIMESTAMP NOT NULL DEFAULT (NOW() + interval '45 days'),
    
    enable_email_notifications BOOLEAN DEFAULT TRUE,
    auto_seat_allocation BOOLEAN DEFAULT FALSE,
    auto_doc_verification BOOLEAN DEFAULT FALSE,
    
    updated_at TIMESTAMP DEFAULT NOW(),
    updated_by INTEGER, -- Changed to Integer to match likely User ID type if Serial, or UUID if UUID. 
    
    CONSTRAINT singleton_check CHECK (id = 1)
);

-- Seed Default Settings
INSERT INTO system_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 2. GENERIC AUDIT LOGS
CREATE TABLE IF NOT EXISTS system_audit_logs (
    log_id SERIAL PRIMARY KEY,
    actor_id INTEGER, -- User ID
    action_type VARCHAR(50),
    target_entity VARCHAR(50),
    old_value JSONB,
    new_value JSONB,
    ip_address INET,
    timestamp TIMESTAMP DEFAULT NOW()
);

-- 3. ADMIN PREFERENCES
CREATE TABLE IF NOT EXISTS admin_preferences (
    user_id INTEGER PRIMARY KEY, -- References users(id)
    theme_mode VARCHAR(10) DEFAULT 'LIGHT',
    notification_frequency VARCHAR(20) DEFAULT 'INSTANT'
);
