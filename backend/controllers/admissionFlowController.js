const pool = require('../config/db');

// --- Helper: Get App ID from User ID ---
async function getAppId(studentId) {
    const res = await pool.query("SELECT id FROM applicants WHERE student_id = $1", [studentId]);
    return res.rows[0]?.id;
}

// --- CONTROLLERS ---

// @desc    Get Current Flow State
// @route   GET /api/flow/state
const getFlowState = async (req, res) => {
    const studentId = parseInt(req.query.studentId) || 0;
    if (!studentId) return res.status(400).json({ error: "Missing Student ID" });

    try {
        const { rows } = await pool.query(`
            SELECT id as application_id, current_step, application_status, doc_status, first_name, last_name, email 
            FROM applicants WHERE student_id = $1
        `, [studentId]);

        if (rows.length === 0) {
            return res.json({ current_step: 0, application_status: 'NEW' });
        }
        res.json(rows[0]);
    } catch (err) {
        console.error("DB Error in getFlowState:", err);
        res.status(500).json({ error: "Database connection failed" });
    }
};

// @desc    Submit Full Application (Legacy Step 1-5 combined or Final Step)
// @route   POST /api/flow/submit
const submitFullApplication = async (req, res) => {
    const { studentId, personal, academic, entrance, documents } = req.body;

    // 1. Strict Server-Side Validation
    if (!studentId) return res.status(400).json({ error: "Student ID is required." });

    // Strict Email Regex
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!personal?.firstName || !personal?.email || !personal?.phone) {
        return res.status(400).json({ error: "Missing personal details (Name, Email, Phone)." });
    }

    if (!emailRegex.test(personal.email)) {
        return res.status(400).json({ error: "Invalid email format. Please use a valid email (e.g., user@example.com)." });
    }
    if (!academic?.board || !academic?.percentage || !academic?.department) {
        return res.status(400).json({ error: "Missing academic details." });
    }
    if (entrance?.score === undefined || entrance?.score === null) {
        return res.status(400).json({ error: "Entrance score is required." });
    }

    let client;

    try {
        client = await pool.connect();
        await client.query('BEGIN');

        // 2. Ensure Student Record Exists (If new student applying)
        const studentCheck = await client.query("SELECT student_id FROM students WHERE student_id = $1", [studentId]);
        if (studentCheck.rows.length === 0) {
            await client.query(`
                INSERT INTO students (student_id, email, password_hash, is_email_verified)
                VALUES ($1, $2, 'hashed_placeholder', TRUE)
                ON CONFLICT (student_id) DO NOTHING
            `, [studentId, personal.email]);
        }

        // 3. Upsert Applicant (Transactional Source of Truth)
        // STATUS: SUBMITTED, DOCS: PENDING (Must be verified by Admin)
        const applicantQuery = `
            INSERT INTO applicants (student_id, first_name, last_name, email, department, current_step, application_status, doc_status, created_at)
            VALUES ($1, $2, $3, $4, $5, 6, 'SUBMITTED', 'PENDING', NOW())
            ON CONFLICT (student_id) DO UPDATE SET
                first_name = EXCLUDED.first_name,
                last_name = EXCLUDED.last_name,
                email = EXCLUDED.email,
                department = EXCLUDED.department,
                current_step = 6,
                application_status = 'SUBMITTED',
                doc_status = 'PENDING'
            RETURNING id;
        `;

        const appRes = await client.query(applicantQuery, [
            studentId,
            personal.firstName,
            personal.lastName,
            personal.email,
            academic.department
        ]);
        const appId = appRes.rows[0].id;

        // 4. Upsert Personal Details
        await client.query(`
            INSERT INTO personal_details (application_id, dob, gender, phone, address, nationality)
            VALUES ($1, $2, $3, $4, $5, $6)
            ON CONFLICT (application_id) DO UPDATE SET
                dob = EXCLUDED.dob,
                gender = EXCLUDED.gender,
                phone = EXCLUDED.phone,
                address = EXCLUDED.address,
                nationality = EXCLUDED.nationality
        `, [appId, personal.dob, personal.gender, personal.phone, personal.address, 'Indian']);

        // 5. Upsert Academic Details
        await client.query(`
            INSERT INTO academic_details (application_id, board_10th, marks_10th, board_12th, marks_12th, stream, passing_year)
            VALUES ($1, 'State Board', 85.00, $2, $3, 'Science', 2025)
            ON CONFLICT (application_id) DO UPDATE SET
                board_12th = EXCLUDED.board_12th,
                marks_12th = EXCLUDED.marks_12th
        `, [appId, academic.board, academic.percentage]);

        // 6. Upsert Evaluations
        await client.query(`
            INSERT INTO evaluations (application_id, type, score, status, exam_date)
            VALUES ($1, 'ENTRANCE_TEST', $2, 'COMPLETED', NOW())
            ON CONFLICT (application_id) DO UPDATE SET
                score = EXCLUDED.score
        `, [appId, entrance.score]);

        // 7. Commit Transaction
        await client.query('COMMIT');

        // 8. Event Emitter
        if (global.io) {
            global.io.emit('new_application', { appId });
            global.io.emit('refresh_applicants'); // Critical for Admin Visibility
        }

        // 9. Success Response (No Rank, No Fake Data)
        res.json({
            success: true,
            applicationId: appId,
            message: "Application Submitted Successfully. Pending Verification."
        });

    } catch (err) {
        if (client) await client.query('ROLLBACK');
        console.error("Submission Transaction Failed:", err);
        res.status(500).json({ error: "Submission Failed: " + err.message });
    } finally {
        if (client) client.release();
    }
};

module.exports = { getFlowState, submitFullApplication };
