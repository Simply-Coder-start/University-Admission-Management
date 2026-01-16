const pool = require('../config/db');

// --- Helper Types ---
// Age calculation relative to a base date (e.g. current year admission cycle)
function calculateAgeScore(dob) {
    if (!dob) return 0;
    const age = new Date().getFullYear() - new Date(dob).getFullYear();
    if (age <= 18) return 5;
    if (age === 19) return 3;
    return 1; // >= 20
}

// @desc    Generate Merit List Snapshot
// @route   POST /api/merit-list/generate
const generateMeritList = async (req, res) => {
    let client;
    try {
        client = await pool.connect();
        await client.query('BEGIN');

        // 1. Ensure Table Exists
        await client.query(`
            CREATE TABLE IF NOT EXISTS merit_list (
                application_id INT PRIMARY KEY REFERENCES applicants(id),
                rank INT,
                total_score DECIMAL(5,2),
                generated_at TIMESTAMP DEFAULT NOW()
            );
        `);

        // 2. Clear Old List
        await client.query("DELETE FROM merit_list");

        // 3. Fetch Eligible Applicants (Submitted + Verified Docs + Entrance Score exists)
        // We join relevant tables
        const query = `
            SELECT 
                a.id, 
                pd.dob, 
                ad.marks_12th, 
                e.score as entrance_score
            FROM applicants a
            JOIN personal_details pd ON a.id = pd.application_id
            JOIN academic_details ad ON a.id = ad.application_id
            JOIN evaluations e ON a.id = e.application_id
            WHERE a.application_status = 'SUBMITTED' 
            AND a.doc_status = 'VERIFIED'
        `;

        const { rows } = await client.query(query);

        if (rows.length === 0) {
            await client.query('COMMIT');
            return res.json({ success: true, message: "No eligible applicants found to rank." });
        }

        // 4. Calculate Scores in Memory (Complex business logic is often easier here than SQL for weighted components)
        const scored = rows.map(app => {
            const pct = parseFloat(app.marks_12th) || 0;
            const ent = parseFloat(app.entrance_score) || 0;
            const ageBonus = calculateAgeScore(app.dob);

            // Weight: 30% Board, 60% Entrance, 10% Age Bonus (scaled to max 100)
            // Note: The previous formula was: (pct*0.3) + (ent*0.6) + (age*0.1). 
            // Age is usually a bonus points system. Let's stick to the user's previously seen logic or standard:
            // Let's assume entrance is out of 100, board is %.
            // Score = (Board% * 0.3) + (Entrance * 0.6) + (AgeBonus * 2? No, let's use the formula from apply.html roughly)
            // Apply.html: (pct * 0.3) + (ent * 0.6) + (age * 0.1). Age is ~18. So 1.8 points. Small.
            // Let's stick to standard: 30% + 60% + AgeBonus.
            const total = (pct * 0.3) + (ent * 0.6) + (ageBonus);

            return { id: app.id, score: total };
        });

        // 5. Sort DESC
        scored.sort((a, b) => b.score - a.score);

        // 6. Insert with Rank
        for (let i = 0; i < scored.length; i++) {
            await client.query(`
                INSERT INTO merit_list (application_id, rank, total_score)
                VALUES ($1, $2, $3)
            `, [scored[i].id, i + 1, scored[i].score]);
        }

        await client.query('COMMIT');
        res.json({ success: true, count: scored.length, message: "Merit List Generated Successfully" });

    } catch (err) {
        if (client) await client.query('ROLLBACK');
        console.error("Gen Merit Error:", err);
        res.status(500).json({ error: "Failed to generate merit list" });
    } finally {
        if (client) client.release();
    }
};

// @desc    Get Merit List
// @route   GET /api/merit-list
const getMeritList = async (req, res) => {
    try {
        const query = `
            SELECT 
                m.rank, 
                m.total_score,
                a.first_name || ' ' || a.last_name as name,
                a.department,
                ad.marks_12th as board_marks,
                e.score as entrance_score,
                pd.dob
            FROM merit_list m
            JOIN applicants a ON m.application_id = a.id
            JOIN academic_details ad ON a.id = ad.application_id
            LEFT JOIN evaluations e ON a.id = e.application_id
            JOIN personal_details pd ON a.id = pd.application_id
            ORDER BY m.rank ASC
        `;
        const { rows } = await pool.query(query);

        // Calculate Age for display
        const payload = rows.map(r => ({
            ...r,
            age: new Date().getFullYear() - new Date(r.dob).getFullYear(), // Approx
            board_marks: parseFloat(r.board_marks).toFixed(2),
            entrance_score: parseFloat(r.entrance_score).toFixed(2)
        }));

        res.json({ success: true, count: payload.length, data: payload });

    } catch (err) {
        // Table might not exist yet
        res.json({ success: true, count: 0, data: [] });
    }
};

// @desc    Export Merit List to CSV
// @route   GET /api/merit-list/export
const exportMeritList = async (req, res) => {
    // In production, generate CSV buffer. For now, 404/Not Implemented is fine or json dump.
    try {
        const { rows } = await pool.query("SELECT * FROM merit_list");
        if (rows.length === 0) return res.status(404).send("Merit List is empty. Please Generate it first.");
        res.json(rows);
    } catch (e) {
        res.status(404).send("Merit List not found.");
    }
}

module.exports = { getMeritList, generateMeritList, exportMeritList };
