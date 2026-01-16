require('dotenv').config(); // Load ENV first
const pool = require('./config/db'); // Then load DB which uses ENV
// Create a direct pool instance if the wrapper doesn't expose logic
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const seedDocs = async () => {
    // Determine if we need a raw pool or can use the module. 
    // The module exports query() wrapper. Let's use a raw pool to be safe for scripts.
    const rawPool = new Pool({
        user: process.env.DB_USER || 'postgres',
        host: process.env.DB_HOST || 'localhost',
        database: process.env.DB_NAME || 'pacific_uni',
        password: process.env.DB_PASSWORD || 'password',
        port: process.env.DB_PORT || 5432,
    });

    try {
        const sql = fs.readFileSync(path.join(__dirname, 'schema_settings.sql'), 'utf8');
        console.log('Running Migration...');
        await rawPool.query(sql); // Use raw pool
        console.log('Migration Complete.');

        // Populate Departments if empty
        // Note: Creating table if not exists first in SQL
        // Then seed
        const check = await rawPool.query(`SELECT to_regclass('public.department_seats')`);

        // Only insert if table exists
        if (check.rows[0].to_regclass) {
            const deptCheck = await rawPool.query('SELECT * FROM department_seats');
            if (deptCheck.rows.length === 0) {
                console.log('Seeding Departments...');
                await rawPool.query(`
                     INSERT INTO department_seats (name, total_seats, occupied_count) VALUES 
                     ('Computer Science', 120, 85),
                     ('Mechanical', 60, 20),
                     ('Civil', 60, 15),
                     ('Electrical', 60, 25);
                 `);
            }
        }

        process.exit();
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

seedDocs();
