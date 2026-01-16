const pool = require('../config/db');

// @desc    Get KPI Card Stats
// @route   GET /api/dashboard/kpis
const getKPIs = async (req, res) => {
    try {
        const [appStats, docStats, seatStats] = await Promise.all([
            pool.query(`SELECT 
                COUNT(*) as total,
                COUNT(CASE WHEN application_status = 'ALLOCATED' THEN 1 END) as allocated,
                COUNT(CASE WHEN application_status = 'REJECTED' THEN 1 END) as rejected
                FROM applicants`),
            pool.query(`SELECT COUNT(*) as pending FROM applicants WHERE doc_status = 'PENDING'`),
            pool.query(`SELECT SUM(total_seats) as total_capacity FROM department_seats`)
        ]);

        const apps = appStats.rows[0];
        const docs = docStats.rows[0];
        const seats = seatStats.rows[0] || {};

        const totalSeats = parseInt(seats.total_capacity) || 0;
        const allocatedCount = parseInt(apps.allocated) || 0;

        res.json({
            applicants: {
                value: parseInt(apps.total) || 0,
                trend: "0%",
                trendColor: "text-gray-500"
            },
            allocation: {
                value: allocatedCount,
                percentage: totalSeats > 0 ? ((allocatedCount / totalSeats) * 100).toFixed(1) + "%" : "0%",
                subtext: `${totalSeats - allocatedCount} seats remaining`
            },
            documents: {
                value: parseInt(docs.pending) || 0,
                status: parseInt(docs.pending) > 20 ? "High Load" : "Normal"
            },
            rejected: {
                value: parseInt(apps.rejected) || 0,
                rate: apps.total > 0 ? ((apps.rejected / apps.total) * 100).toFixed(1) + "%" : "0%"
            }
        });

    } catch (err) {
        console.error("KPI Error (Zero State Fallback)", err.message);
        // Fallback ZERO State (Production Requirement)
        res.json({
            applicants: { value: 0, trend: "0%" },
            allocation: { value: 0, percentage: "0%", subtext: "0 seats remaining" },
            documents: { value: 0, status: "Normal" },
            rejected: { value: 0, rate: "0%" }
        });
    }
};

// @desc    Get Demand Chart Data (Bar)
// @route   GET /api/dashboard/charts/demand
const getDemandChart = async (req, res) => {
    try {
        const query = `
            SELECT 
                department as name, 
                COUNT(*) as applicant_count 
            FROM applicants 
            GROUP BY department
        `;
        const { rows } = await pool.query(query);

        // Map data or return empty if no rows
        if (rows.length === 0) return res.json([]);

        // Merge with capacity logic (simple)
        const chartData = rows.map(r => ({
            name: r.name || 'General',
            applicants: parseInt(r.applicant_count),
            seats: 0
        }));

        chartData.sort((a, b) => b.applicants - a.applicants);
        res.json(chartData);
    } catch (err) {
        // Zero State
        res.json([]);
    }
};

// @desc    Get Allocation Pie Chart
// @route   GET /api/dashboard/charts/allocation
const getAllocationChart = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT 
                COUNT(CASE WHEN application_status = 'ALLOCATED' THEN 1 END) as allocated,
                COUNT(CASE WHEN application_status = 'WAITLISTED' THEN 1 END) as waitlisted
            FROM applicants
        `);

        const allocated = parseInt(result.rows[0].allocated) || 0;
        const waitlisted = parseInt(result.rows[0].waitlisted) || 0;

        // If 0 data, return compatible structure with 0 values
        res.json({
            labels: ['Allocated', 'Available', 'Waitlisted'],
            datasets: [allocated, 0, waitlisted]
        });
    } catch (err) {
        res.json({
            labels: ['Allocated', 'Available', 'Waitlisted'],
            datasets: [0, 0, 0] // Zero State
        });
    }
};

// @desc    Get Activity Feed
// @route   GET /api/dashboard/activity
const getRecentActivity = async (req, res) => {
    try {
        const query = `
            SELECT action, details, timestamp 
            FROM application_audit_logs 
            ORDER BY timestamp DESC 
            LIMIT 10
        `;
        const { rows } = await pool.query(query);

        const activity = rows.map(row => ({
            text: `${row.action}: ${row.details}`,
            time: new Date(row.timestamp).toLocaleTimeString(),
            user: 'System'
        }));

        res.json(activity);
    } catch (err) {
        // Zero State
        res.json([]);
    }
};

// @desc    Aggregated Dashboard Stats (Prompt Requirement)
// @route   GET /api/admin/dashboard
const getDashboardStats = async (req, res) => {
    try {
        // Reuse internal logic or duplicate queries for speed (Running parallel)
        // We'll run parallel queries here for valid aggregation

        const [kpiRes, demandRes, allocRes] = await Promise.all([
            pool.query(`SELECT 
                COUNT(*) as total,
                COUNT(CASE WHEN application_status = 'ALLOCATED' THEN 1 END) as allocated,
                COUNT(CASE WHEN application_status = 'REJECTED' THEN 1 END) as rejected,
                COUNT(CASE WHEN doc_status = 'PENDING' THEN 1 END) as pending_docs
                FROM applicants`),
            pool.query(`SELECT department as name, COUNT(*) as applicant_count FROM applicants GROUP BY department`),
            pool.query(`SELECT SUM(total_seats) as total_capacity FROM department_seats`) // assuming table exists
        ]);

        const kpi = kpiRes.rows[0];
        const demand = demandRes.rows;

        // Construct Single Object
        res.json({
            stats: {
                total_applicants: parseInt(kpi.total),
                allocated: parseInt(kpi.allocated),
                pending_docs: parseInt(kpi.pending_docs)
            },
            charts: {
                demand: demand
            }
        });

    } catch (err) {
        console.error("Dashboard Aggregate Error", err);
        res.status(500).json({ error: "Dashboard Data Failed" });
    }
};

module.exports = { getKPIs, getDemandChart, getAllocationChart, getRecentActivity, getDashboardStats };
