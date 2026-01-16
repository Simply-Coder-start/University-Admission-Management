const { connectMongo } = require('../config/mongo');
const applicationService = require('../services/applicationService');
const Notification = require('../models/Notification');
const MeritList = require('../models/MeritList');
// const DepartmentSeats = require('../models/DepartmentSeats'); // Removing dependency to keep it simple or use below
const mongoose = require('mongoose');

async function ensureConnected() {
    await connectMongo();
}

// @desc    Update Student Profile
// @route   PATCH /api/student/profile/:id
// @access  Student
exports.updateStudentProfile = async (req, res) => {
    try {
        await ensureConnected();
        const { id } = req.params;
        const updates = req.body;

        // Prevent updating critical fields
        delete updates.application_id;
        delete updates.application_status;
        delete updates.evaluation_score;

        const updatedStudent = await applicationService.updateApplication(id, updates);

        if (!updatedStudent) {
            return res.status(404).json({ error: 'Student not found' });
        }

        // Real-time Notification for Admin
        if (global.io) {
            const notif = {
                title: 'Profile Updated',
                message: `${updatedStudent.first_name} updated their profile.`,
                type: 'info',
                recipient_role: 'admin',
                link: '/applicants.html',
                created_at: new Date()
            };
            global.io.emit('new_notification', notif);
            await Notification.create(notif);
        }

        res.json({ message: 'Profile updated successfully', student: updatedStudent });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to update profile' });
    }
};

// @desc    Get Student Stats (Rank, Probability, Fees)
// @route   GET /api/student/stats/:id
exports.getStudentStats = async (req, res) => {
    try {
        await ensureConnected();
        const { id } = req.params;

        const student = await applicationService.getApplicationById(id);
        if (!student) return res.status(404).json({ error: 'Student not found' });

        // 1. Rank & Merit
        const meritRecord = await MeritList.findOne({ application_id: id });
        const rank = meritRecord ? meritRecord.rank : 'N/A';
        const previousRank = meritRecord ? (meritRecord.previous_rank || 0) : 0;

        // Rank Delta
        let rankDelta = 0;
        if (rank !== 'N/A' && previousRank !== 0) {
            rankDelta = previousRank - rank; // Positive means improvement (lower rank number)
        }

        // 2. Chance Calculation
        let chanceRate = 0;
        let seatStatus = student.application_status; // ALLOCATED, SUBMITTED, REJECTED

        if (seatStatus === 'ALLOCATED') {
            chanceRate = 100;
        } else if (student.application_status === 'REJECTED') {
            chanceRate = 0;
        } else if (meritRecord) {
            // Get Dept Capacity & Total Applicants
            // In a real scenario, count specific department applicants
            // Using logic: Chance = (Capacity / Rank) * CompetitionFactor

            const dept = student.department || 'Computer Science';
            const CAPACITY = 60; // Mock capacity (Logic as requested)
            const totalApplicants = await MeritList.countDocuments({}); // Approximation

            if (rank <= CAPACITY) {
                // Within capacity -> almost certain
                chanceRate = 98;
            } else {
                // Waiting list logic
                const waitingListPos = rank - CAPACITY;
                // Probability drops as you go further down
                // e.g. Rank 61 (Pos 1) = 80%, Rank 120 (Pos 60) = 10%

                // Formula: 100 * (1 - (Rank / (Capacity * 2.5)))
                // Capped at 5% min
                chanceRate = Math.max(5, 100 * (1 - (rank / (CAPACITY * 2))));
            }
        } else {
            // Pre-merit list estimation
            chanceRate = 45; // Default neutral
        }

        // 3. Fees
        const fees = {
            status: student.fee_status || 'PENDING',
            amount: 25000, // Dynamic based on dept logic could go here
            currency: 'USD',
            dueDate: '2026-02-01'
        };

        res.json({
            rank,
            previousRank,
            rankDelta,
            chanceRate: Math.round(chanceRate),
            seatStatus,
            fees
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to fetch stats' });
    }
};
