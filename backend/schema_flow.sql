-- ADMISSION FLOW SCHEMA (Steps 1-6)

-- 1. STUDENTS (Auth Identity)
CREATE TABLE IF NOT EXISTS students (
    student_id SERIAL PRIMARY KEY,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    is_email_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW()
);

-- 2. APPLICATIONS (The State Machine)
-- Extending existing 'applicants' table or ensuring it exists
-- Mapping: application_id -> applicants.id
CREATE TABLE IF NOT EXISTS applicants (
    id SERIAL PRIMARY KEY,
    student_id INT UNIQUE REFERENCES students(student_id),
    current_step INT DEFAULT 1, -- 1: Register, 2: Profile, 3: Docs, 4: Entrance, 5: Review, 6: Result
    application_status VARCHAR(50) DEFAULT 'DRAFT', -- DRAFT, IN_PROGRESS, SUBMITTED, REVIEW, MERIT, COMPLETED
    
    -- Denormalized Basic Info (for easy dashboard access)
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    email VARCHAR(150),
    department VARCHAR(100),
    
    -- Status Flags
    doc_status VARCHAR(50) DEFAULT 'PENDING',
    payment_status VARCHAR(50) DEFAULT 'PENDING',
    
    created_at TIMESTAMP DEFAULT NOW()
);

-- 3. DETAILS TABLES (Step 2)
CREATE TABLE IF NOT EXISTS personal_details (
    application_id INT PRIMARY KEY REFERENCES applicants(id),
    dob DATE,
    gender VARCHAR(20),
    phone VARCHAR(20),
    address TEXT,
    nationality VARCHAR(50)
);

CREATE TABLE IF NOT EXISTS academic_details (
    application_id INT PRIMARY KEY REFERENCES applicants(id),
    board_10th VARCHAR(100),
    marks_10th DECIMAL(5,2),
    board_12th VARCHAR(100),
    marks_12th DECIMAL(5,2),
    stream VARCHAR(50),
    passing_year INT
);

-- 4. EVALUATIONS (Step 4)
CREATE TABLE IF NOT EXISTS evaluations (
    application_id INT PRIMARY KEY REFERENCES applicants(id),
    type VARCHAR(50) DEFAULT 'ENTRANCE_TEST',
    score DECIMAL(5,2),
    status VARCHAR(50) DEFAULT 'SCHEDULED', -- SCHEDULED, ATTENDED, COMPLETED
    exam_date TIMESTAMP
);

-- 5. REVIEWS (Step 5)
CREATE TABLE IF NOT EXISTS application_reviews (
    id SERIAL PRIMARY KEY,
    application_id INT REFERENCES applicants(id),
    reviewer_id INT, -- Admin ID
    decision VARCHAR(50), -- APPROVED, REJECTED, ON_HOLD
    remarks TEXT,
    reviewed_at TIMESTAMP DEFAULT NOW()
);

-- SEED MOCK STUDENT (For Development)
INSERT INTO students (email, password_hash, is_email_verified) 
VALUES ('student@demo.com', 'hashed_pw', TRUE)
ON CONFLICT DO NOTHING;

-- SEED MOCK APPLICATION linked to student
INSERT INTO applicants (student_id, email, current_step, application_status, first_name, last_name, department)
VALUES ((SELECT student_id FROM students WHERE email='student@demo.com'), 'student@demo.com', 2, 'IN_PROGRESS', 'Demo', 'Student', 'Computer Science')
ON CONFLICT (student_id) DO NOTHING;
