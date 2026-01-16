const pool = require('../config/db');

// @desc    Get filtered applicants with smart search
// @route   GET /api/v1/applicants
// @desc    Get filtered applicants with smart search
// @route   GET /api/v1/applicants
const getApplicants = async (req, res) => {
    try {
        const { search, limit = 20, page = 1, department, doc_status, min_score } = req.query;
        const offset = (page - 1) * limit;

        // Dynamic Filtering
        let whereClause = "WHERE 1=1";
        let values = [];
        let valIdx = 1;

        if (search) {
            whereClause += ` AND (a.first_name ILIKE $${valIdx} OR a.last_name ILIKE $${valIdx} OR a.email ILIKE $${valIdx})`;
            values.push(`%${search}%`);
            valIdx++;
        }
        if (department) {
            whereClause += ` AND a.department = $${valIdx}`;
            values.push(department);
            valIdx++;
        }
        if (doc_status) {
            whereClause += ` AND a.doc_status = $${valIdx}`;
            values.push(doc_status);
            valIdx++;
        }
        // Min Score filter (requires joining evaluations/merit)
        // We'll handle this in the HAVING or by joining first. joining evaluations is safer.

        // Complex Query to satisfy Frontend "Shape"
        const query = `
            SELECT 
                a.id, 
                a.created_at,
                a.first_name, 
                a.last_name, 
                a.email, 
                a.department as dept_name,
                a.doc_status, 
                a.application_status as app_status,
                COALESCE(e.score, 0) as merit_score,
                m.rank
            FROM applicants a
            LEFT JOIN evaluations e ON a.id = e.application_id
            LEFT JOIN merit_list m ON a.id = m.application_id
            ${whereClause}
            ORDER BY a.created_at DESC 
            LIMIT $${valIdx} OFFSET $${valIdx + 1}
        `;

        values.push(limit, offset);

        const { rows } = await pool.query(query, values);

        // Transformation for Frontend
        const formatted = rows.map(r => ({
            application_uuid: `APP-2025-${r.id}`,
            avatar_url: `https://ui-avatars.com/api/?name=${r.first_name}+${r.last_name}&background=0F172A&color=fff&bold=true`,
            first_name: r.first_name,
            last_name: r.last_name,
            email: r.email,
            dept_name: r.dept_name,
            merit_score: parseFloat(r.merit_score || 0).toFixed(1),
            doc_status: r.doc_status,
            app_status: r.app_status,
            is_offline: false // TODO: Add flag if needed
        }));

        res.json({
            meta: { total: rows.length, page: parseInt(page), limit: parseInt(limit) }, // Todo: Get real total count
            data: formatted
        });
    } catch (err) {
        console.error("Applicant Fetch Error:", err);
        res.status(500).json({ error: "Server Error" });
    }
};

// @desc    Manual Entry
// @route   POST /api/v1/applicants/manual
// @desc    Manual Entry
// @route   POST /api/v1/applicants/manual
const createManualApplicant = async (req, res) => {
    const { fullName, department } = req.body;
    try {
        // Split Name
        const parts = fullName.split(" ");
        const first = parts[0];
        const last = parts.slice(1).join(" ") || "";

        // Minimal Insert
        const query = `
            INSERT INTO applicants (first_name, last_name, department, application_status, doc_status, email)
            VALUES ($1, $2, $3, 'SUBMITTED', 'VERIFIED', 'offline@entry')
            RETURNING id
        `;
        await pool.query(query, [first, last, department]);

        // Notify Admin Clients
        if (global.io) global.io.emit('refresh_applicants');

        res.json({ success: true });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Cannot create applicant" });
    }
}

module.exports = { getApplicants, createManualApplicant };
