const useMongo = (process.env.DB_DRIVER || 'postgres') === 'mongo';
let pool;
if (!useMongo) {
    pool = require('../config/db');
}
let settingsService;
if (useMongo) {
    settingsService = require('../services/settingsService');
}

// Helper: Log Audit Event
const logAudit = async (actorId, action, target, oldVal, newVal, ip) => {
    try {
        await pool.query(
            `INSERT INTO system_audit_logs (actor_id, action_type, target_entity, old_value, new_value, ip_address)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [actorId || 1, action, target, JSON.stringify(oldVal), JSON.stringify(newVal), ip]
        );
    } catch (e) {
        console.error("Audit Log Error:", e);
    }
};

// @desc    Get All System Settings
// @route   GET /api/admin/system-settings
const getSystemSettings = async (req, res) => {
    try {
        if (useMongo) {
            const doc = await settingsService.getSystemSettings();
            return res.json(doc);
        }
        const { rows } = await pool.query('SELECT * FROM system_settings WHERE id = 1');
        if (rows.length === 0) {
            await pool.query('INSERT INTO system_settings (id) VALUES (1)');
            return res.json((await pool.query('SELECT * FROM system_settings WHERE id = 1')).rows[0]);
        }
        res.json(rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server Error' });
    }
};

// @desc    Update System Toggles
// @route   PATCH /api/admin/system-settings
const updateSystemSettings = async (req, res) => {
    try {
        const updates = req.body;
        if (useMongo) {
            const updated = await settingsService.updateSettings(updates, req.user?.id, req.ip);
            if (updates.auto_seat_allocation) {
                if (global.io) global.io.emit('allocation_update', { message: 'Auto-Allocation Engine Started via Settings' });
            }
            return res.json(updated);
        }
        // Fetch Old state for audit
        const oldState = (await pool.query('SELECT * FROM system_settings WHERE id = 1')).rows[0];
        if (updates.auto_seat_allocation === true) {
            const now = new Date();
            const startDate = new Date(oldState.allocation_start_date);
            if (now < startDate) {
                return res.status(400).json({ error: "Cannot enable Auto-Allocation before the scheduled Start Date." });
            }
        }
        const fields = Object.keys(updates).map((k, i) => `${k} = $${i + 2}`).join(', ');
        const values = Object.values(updates);
        const query = `UPDATE system_settings SET ${fields}, updated_at = NOW() WHERE id = 1 RETURNING *`;
        const { rows } = await pool.query(query, [1, ...values]);
        await logAudit(req.user?.id, 'UPDATE_SETTINGS', 'System', oldState, rows[0], req.ip);
        if (updates.auto_seat_allocation && !oldState.auto_seat_allocation) {
            if (global.io) global.io.emit('allocation_update', { message: 'Auto-Allocation Engine Started via Settings' });
        }
        res.json(rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Update Failed' });
    }
};

// @desc    Update Seat Configuration
// @route   PUT /api/admin/seats
// @desc    Update Seat Configuration
// @route   PUT /api/admin/seats
const updateSeats = async (req, res) => {
    try {
        if (useMongo) {
            const results = await settingsService.updateSeats(req.body, req.user?.id, req.ip);
            return res.json({ success: true, data: results });
        }

        const client = await pool.getConnection(); // Use getConnection for MySQL
        try {
            await client.query('BEGIN');
            const updates = req.body; // Array: [{ dept_id: 1, new_capacity: 60 }]
            const results = [];

            for (const item of updates) {
                const { dept_id, new_capacity } = item;

                // 1. Check Constraint
                // Mapping dept_id to name is complex in SQL if relying on IDs
                // Assuming department_seats table has id and name
                const deptRes = await client.query('SELECT name FROM department_seats WHERE id = ?', [dept_id]);
                if (deptRes[0].length === 0) throw new Error(`Department ID ${dept_id} not found`);
                const deptName = deptRes[0][0].name;

                const allocRes = await client.query(
                    `SELECT COUNT(*) as count FROM applicants WHERE department = ? AND application_status = 'ALLOCATED'`,
                    [deptName]
                );

                const allocatedCount = parseInt(allocRes[0][0]?.count || 0);

                if (new_capacity < allocatedCount) {
                    throw new Error(`Conflict: Cannot reduce capacity to ${new_capacity}. Department ${deptName} has ${allocatedCount} allocated seats.`);
                }

                // 2. Update
                const oldRes = await client.query('SELECT * FROM department_seats WHERE id = ?', [dept_id]);
                const oldSeat = oldRes[0][0];

                await client.query(
                    'UPDATE department_seats SET total_seats = ? WHERE id = ?',
                    [new_capacity, dept_id]
                );

                // Fetch updated
                const updRes = await client.query('SELECT * FROM department_seats WHERE id = ?', [dept_id]);
                results.push(updRes[0][0]);

                // Audit
                await logAudit(req.user?.id, 'UPDATE_SEATS', `Dept ${dept_id}`, { capacity: oldSeat.total_seats }, { capacity: new_capacity }, req.ip);
            }

            await client.query('COMMIT');
            res.json({ success: true, data: results });

        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }
    } catch (err) {
        console.error(err);
        res.status(400).json({ error: err.message });
    }
};

// @desc    Update Timeline
// @route   PUT /api/admin/timeline
const updateTimeline = async (req, res) => {
    try {
        const { start, end, merit, allocation } = req.body;
        if (new Date(start) >= new Date(end)) return res.status(400).json({ error: "Start Date must be before End Date" });
        if (new Date(end) >= new Date(merit)) return res.status(400).json({ error: "End Date must be before Merit Publish" });
        if (useMongo) {
            const updated = await settingsService.updateTimeline({ start, end, merit, allocation }, req.user?.id, req.ip);
            return res.json(updated);
        }
        const query = `
            UPDATE system_settings 
            SET application_start_date = $1, application_end_date = $2, merit_publish_date = $3, allocation_start_date = $4, updated_at = NOW()
            WHERE id = 1 RETURNING *
        `;
        const { rows } = await pool.query(query, [start, end, merit, allocation]);
        await logAudit(req.user?.id, 'UPDATE_TIMELINE', 'System', {}, rows[0], req.ip);
        res.json(rows[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server Error' });
    }
};

module.exports = {
    getSystemSettings,
    updateSystemSettings,
    updateSeats,
    updateTimeline
};
