const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

// Strict Email Regex
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// @desc    Start Application (Entry Stage - Registration)
// @route   POST /api/auth/start-application
router.post('/start-application', async (req, res) => {
    const { fullName, email, mobile, address } = req.body;

    // 1. Strict Validation
    if (!fullName || !email || !mobile || !address) {
        return res.status(400).json({ error: "All fields are required: Full Name, Email, Phone, Address." });
    }

    if (!emailRegex.test(email)) {
        return res.status(400).json({ error: "Invalid email format. Please use a valid email (e.g., user@example.com)." });
    }

    let client;

    try {
        client = await pool.connect();
        await client.query('BEGIN');

        // Generate a pseudo-random ID for demo purposes (In prod, use serial or UUID)
        // We use Math.floor(Date.now() / 1000) simply to get a growing integer
        // Or check max id. For now, let's assume student_id is user provided or random if not using Serial.
        // The schema might have simple int. Let's use a random 5 digit for uniqueness in this demo scope.
        // Better: Check if email exists to reuse ID.

        let studentId;
        const studentCheck = await client.query("SELECT student_id FROM students WHERE email = $1", [email]);

        if (studentCheck.rows.length > 0) {
            studentId = studentCheck.rows[0].student_id;
        } else {
            studentId = Math.floor(10000 + Math.random() * 90000); // 5 digit ID
            await client.query(`
                INSERT INTO students (student_id, email, password_hash, is_email_verified)
                VALUES ($1, $2, 'hashed_placeholder', TRUE)
            `, [studentId, email]);
        }

        // Upsert Applicant - Step 1 Complete
        // Status: DRAFT / IN_PROGRESS
        const applicantQuery = `
            INSERT INTO applicants (student_id, first_name, last_name, email, current_step, application_status, doc_status, created_at)
            VALUES ($1, $2, $3, $4, 2, 'IN_PROGRESS', 'PENDING', NOW())
            ON CONFLICT (student_id) DO UPDATE SET
                first_name = EXCLUDED.first_name,
                last_name = EXCLUDED.last_name,
                email = EXCLUDED.email,
                current_step = GREATEST(applicants.current_step, 2)
            RETURNING id;
        `;

        // Split name (Simple logic)
        const nameParts = fullName.trim().split(' ');
        const firstName = nameParts[0];
        const lastName = nameParts.slice(1).join(' ') || '';

        const appRes = await client.query(applicantQuery, [
            studentId,
            firstName,
            lastName,
            email
        ]);
        const appId = appRes.rows[0].id;

        // Optionally, save partial personal details (address, phone)
        // We might need to insert into personal_details early or wait for Step 2.
        // Let's insert what we have to be safe.
        await client.query(`
            INSERT INTO personal_details (application_id, phone, address, dob, gender, nationality)
            VALUES ($1, $2, $3, NULL, NULL, 'Indian')
            ON CONFLICT (application_id) DO UPDATE SET
                phone = EXCLUDED.phone,
                address = EXCLUDED.address
        `, [appId, mobile, address]);

        await client.query('COMMIT');

        // Return Context
        res.json({
            success: true,
            message: "Application Started",
            isNewUser: studentCheck.rows.length === 0,
            applicationId: appId,
            studentId: studentId,
            user: { name: fullName, email, role: 'student' }
        });

    } catch (err) {
        if (client) await client.query('ROLLBACK');
        console.error("Start Application Error:", err);
        res.status(500).json({ error: "Database error: " + err.message });
    } finally {
        if (client) client.release();
    }
});

// Mock Login (Kept for Admin access)
router.post('/login', (req, res) => {
    const { email, password } = req.body;

    // Simple Mock Logic for Admin
    if (email === 'admin@pacific.edu' && password === 'admin') {
        const user = { id: 'u1', role: 'admin', name: 'Admin User' };
        const token = jwt.sign(user, process.env.JWT_SECRET || 'secret_key', { expiresIn: '1h' });
        return res.json({ token, user });
    }

    // For students, we might want to check DB too, but sticking to the flow
    if (email === 'student@pacific.edu' && password === 'student') {
        const user = { id: 'u2', role: 'student', name: 'Alex Sterling' };
        const token = jwt.sign(user, process.env.JWT_SECRET || 'secret_key', { expiresIn: '1h' });
        return res.json({ token, user });
    }

    return res.status(401).json({ error: 'Invalid Credentials' });
});

module.exports = router;
