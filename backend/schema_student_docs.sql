-- DOCUMENT UPLOAD MODULE SCHEMA

-- 1. CONFIG: Document Types (Centralized Config)
CREATE TABLE IF NOT EXISTS document_types (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    allowed_formats VARCHAR(100) DEFAULT 'pdf,jpg,png',
    max_size_mb INT DEFAULT 5,
    is_required BOOLEAN DEFAULT TRUE,
    description TEXT
);

-- Seed Default Types
INSERT INTO document_types (name, allowed_formats, max_size_mb, is_required)
VALUES 
    ('12th Marksheet', 'pdf,jpg,png', 5, TRUE),
    ('ID Proof (Aadhar/Passport)', 'pdf,jpg,png', 5, TRUE),
    ('Photograph', 'jpg,png', 2, TRUE),
    ('Transfer Certificate', 'pdf', 5, FALSE)
ON CONFLICT DO NOTHING;

-- 2. DATA: Student Documents
-- Links to Applicants table (assuming standard 'applicants' table exists)
CREATE TABLE IF NOT EXISTS student_documents (
    id SERIAL PRIMARY KEY,
    application_id INT REFERENCES applicants(id), -- The student application
    document_type_id INT REFERENCES document_types(id),
    file_path TEXT NOT NULL,
    file_name TEXT,
    mime_type VARCHAR(50),
    file_size INT, -- in bytes
    status VARCHAR(50) DEFAULT 'PENDING', -- PENDING, VERIFIED, REJECTED
    rejection_reason TEXT,
    uploaded_at TIMESTAMP DEFAULT NOW(),
    verified_at TIMESTAMP,
    verified_by INT,
    UNIQUE(application_id, document_type_id) -- One active doc per type per student
);

-- 3. AUDIT: Upload Logs
CREATE TABLE IF NOT EXISTS document_upload_logs (
    id SERIAL PRIMARY KEY,
    document_id INT,
    action VARCHAR(50), -- UPLOAD, REUPLOAD
    timestamp TIMESTAMP DEFAULT NOW()
);

-- 4. UPDATE APPLICANTS TABLE
-- Ensure column exists for status tracking
ALTER TABLE applicants ADD COLUMN IF NOT EXISTS doc_status VARCHAR(50) DEFAULT 'PENDING';
