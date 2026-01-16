const pool = require('../config/db');

// @desc    Get Stats for Department Cards
// @route   GET /api/allocation/stats
const getSeatStats = async (req, res) => {
    try {
        // dynamic calculation from real allocations + seat config
        const query = `
            SELECT 
                ds.name as department, 
                ds.total_seats as "totalSeats",
                (SELECT COUNT(*) FROM seat_allocations sa 
                 JOIN applicants a ON sa.application_id = a.id 
                 WHERE a.department = ds.name AND sa.status = 'ALLOCATED') as allocated,
                ds.total_seats - (SELECT COUNT(*) FROM seat_allocations sa 
                 JOIN applicants a ON sa.application_id = a.id 
                 WHERE a.department = ds.name AND sa.status = 'ALLOCATED') as available
            FROM department_seats ds
        `;
        const { rows } = await pool.query(query);

        // Compute fill percentage
        const stats = rows.map(row => ({
            department: row.department,
            totalSeats: row.totalSeats,
            allocated: parseInt(row.allocated),
            available: parseInt(row.available),
            waitingList: 0, // Todo: calculate waitlist from applicants table where status='WAITLISTED'
            fillPercentage: Math.round((parseInt(row.allocated) / row.totalSeats) * 100),
            progressWidth: `${Math.round((parseInt(row.allocated) / row.totalSeats) * 100)}%`
        }));

        res.json(stats);
    } catch (err) {
        console.error("Stats Error:", err);
        res.status(500).json([]);
    }
};

// @desc    Get Allocation List (Weighted Merit)
// @route   GET /api/allocation/list
const getAllocationList = async (req, res) => {
    try {
        // Ensure table exists just in case
        await pool.query(`
            CREATE TABLE IF NOT EXISTS seat_allocations (
                id SERIAL PRIMARY KEY,
                application_id INT UNIQUE REFERENCES applicants(id),
                status VARCHAR(50) DEFAULT 'ALLOCATED',
                allocated_at TIMESTAMP DEFAULT NOW()
            );
        `);

        // Join with merit list info
        const query = `
            SELECT 
                m.rank,
                a.id as id,
                a.first_name || ' ' || a.last_name as full_name,
                a.department as department_name,
                m.final_score as merit_score,
                COALESCE(sa.status, 'PENDING') as status
            FROM merit_list m
            JOIN applicants a ON m.application_id = a.id
            LEFT JOIN seat_allocations sa ON a.id = sa.application_id
            ORDER BY m.rank ASC
        `;
        const { rows } = await pool.query(query);
        res.json(rows);
    } catch (err) {
        console.error("List Error:", err);
        res.json([]);
    }
};

// @desc    Run Batch Allocation
// @route   POST /api/allocations/run
const runAllocation = async (req, res) => {
    let client;
    try {
        client = await pool.connect();
        await client.query('BEGIN');

        // 1. Ensure Table
        await client.query(`
            CREATE TABLE IF NOT EXISTS seat_allocations (
                id SERIAL PRIMARY KEY,
                application_id INT UNIQUE REFERENCES applicants(id),
                status VARCHAR(50) DEFAULT 'ALLOCATED',
                allocated_at TIMESTAMP DEFAULT NOW()
            );
        `);

        // 2. Clear previous? (Optional, maybe we append, but for "Run Cycle" usually we reset non-confirmed)
        // For this demo, let's assume we implement incremental allocation for "PENDING" seats.

        // 3. Get Seats Config
        const seatsRes = await client.query("SELECT * FROM department_seats");
        const seatsMap = {}; // Dept -> {total, used}
        seatsRes.rows.forEach(r => seatsMap[r.name] = { total: r.total_seats, used: 0 });

        // Count existing allocations
        const usedRes = await client.query(`
            SELECT a.department, COUNT(*) as cnt 
            FROM seat_allocations sa
            JOIN applicants a ON sa.application_id = a.id
            WHERE sa.status = 'ALLOCATED'
            GROUP BY a.department
        `);
        usedRes.rows.forEach(r => {
            if (seatsMap[r.department]) seatsMap[r.department].used = parseInt(r.cnt);
        });

        // 4. Get Eligible Candidates (In Merit List, Not yet Allocated)
        const candidatesRes = await client.query(`
            SELECT m.application_id, m.rank, a.department 
            FROM merit_list m
            JOIN applicants a ON m.application_id = a.id
            LEFT JOIN seat_allocations sa ON m.application_id = sa.application_id
            WHERE sa.id IS NULL
            ORDER BY m.rank ASC
        `);

        const candidates = candidatesRes.rows;
        let allocatedCount = 0;

        for (const cand of candidates) {
            const dept = cand.department;
            if (!seatsMap[dept]) continue; // Unknown dept

            if (seatsMap[dept].used < seatsMap[dept].total) {
                // ALLOCATE
                await client.query(`
                    INSERT INTO seat_allocations (application_id, status) VALUES ($1, 'ALLOCATED')
                `, [cand.application_id]);

                await client.query(`
                    UPDATE applicants SET application_status = 'ALLOCATED' WHERE id = $1
                `, [cand.application_id]);

                seatsMap[dept].used++;
                allocatedCount++;
            } else {
                // WAITLIST
                await client.query(`
                    UPDATE applicants SET application_status = 'WAITLISTED' WHERE id = $1
                `, [cand.application_id]);
            }
        }

        await client.query('COMMIT');
        res.json({ success: true, allocated: allocatedCount, message: `Allocated ${allocatedCount} seats.` });

    } catch (err) {
        if (client) await client.query('ROLLBACK');
        console.error("Allocation Run Error:", err);
        res.status(500).json({ success: false, error: err.message });
    } finally {
        if (client) client.release();
    }
};

// @desc    Manual Allocate
// @route   POST /api/allocation/manual
const allocateManual = async (req, res) => {
    const { applicantId } = req.body;
    let client;
    try {
        client = await pool.connect();
        await client.query('BEGIN');

        // Check availability
        const { rows } = await client.query("SELECT department FROM applicants WHERE id = $1", [applicantId]);
        if (rows.length === 0) throw new Error("Applicant not found");
        const dept = rows[0].department;

        // Force Allocate
        await client.query(`
            INSERT INTO seat_allocations (application_id, status) VALUES ($1, 'ALLOCATED')
            ON CONFLICT (application_id) DO UPDATE SET status = 'ALLOCATED'
        `, [applicantId]);

        await client.query(`
            UPDATE applicants SET application_status = 'ALLOCATED' WHERE id = $1
        `, [applicantId]);

        await client.query('COMMIT');
        res.json({ success: true });

    } catch (err) {
        if (client) await client.query('ROLLBACK');
        res.status(500).json({ error: err.message });
    } finally {
        if (client) client.release();
    }
};

module.exports = { getSeatStats, getAllocationList, runAllocation, allocateManual };
