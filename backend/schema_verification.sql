-- 1. SETUP SCHEMA FOR DOCUMENT VERIFICATION & OFFER LOGIC

-- Ensure Seat Allocations Logic Exists
CREATE TABLE IF NOT EXISTS seat_allocations (
    id SERIAL PRIMARY KEY,
    app_id INT UNIQUE REFERENCES applicants(id),
    allocation_status VARCHAR(50) DEFAULT 'ALLOCATED', -- ALLOCATED, WAITLISTED, REVOKED
    allocated_at TIMESTAMP DEFAULT NOW()
);

-- Ensure Email Logs Exists
CREATE TABLE IF NOT EXISTS email_logs (
    id SERIAL PRIMARY KEY,
    app_id INT REFERENCES applicants(id),
    type VARCHAR(50), -- ADMISSION_OFFER, REGISTRATION, REJECTION
    status VARCHAR(50) DEFAULT 'SENT',
    sent_at TIMESTAMP DEFAULT NOW()
);

-- Ensure Documents Table Exists (Referenced in prompt)
CREATE TABLE IF NOT EXISTS documents (
    id SERIAL PRIMARY KEY,
    app_id INT REFERENCES applicants(id),
    name VARCHAR(100), -- 10th Marksheet, etc.
    status VARCHAR(50) DEFAULT 'PENDING', -- PENDING, VERIFIED, REJECTED
    verification_comments TEXT,
    verified_by INT, -- admin user id
    verified_at TIMESTAMP
);

-- 2. CREATE FUNCTIONAL VIEW FOR DASHBOARD (The "Brain")
CREATE OR REPLACE VIEW view_verification_dashboard AS
SELECT 
    a.id AS app_id,
    concat(a.first_name, ' ', a.last_name) AS full_name,
    a.email,
    a.department AS dept_name,
    
    -- Derived Document Status
    CASE 
        WHEN EXISTS (SELECT 1 FROM documents doc WHERE doc.app_id = a.id AND doc.status = 'REJECTED') THEN 'REJECTED'
        WHEN EXISTS (SELECT 1 FROM documents doc WHERE doc.app_id = a.id AND doc.status = 'PENDING') THEN 'PENDING'
        ELSE 'VERIFIED'
    END AS doc_summary_status,

    -- Seat Status
    COALESCE(s.allocation_status, 'NOT_ALLOCATED') AS seat_status,

    -- Email Status
    CASE 
        WHEN EXISTS (SELECT 1 FROM email_logs e WHERE e.app_id = a.id AND e.type = 'ADMISSION_OFFER') THEN 'SENT'
        ELSE 'NOT_SENT'
    END AS email_status

FROM applicants a
LEFT JOIN seat_allocations s ON a.id = s.app_id
WHERE a.status != 'DRAFT'; -- Only relevant apps
