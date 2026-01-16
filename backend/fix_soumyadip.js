const mongoose = require('mongoose');
require('dotenv').config();
const { connectMongo } = require('./config/mongo');
const SeatAllocation = require('./models/SeatAllocation');
const Application = require('./models/Application');
const DepartmentSeats = require('./models/DepartmentSeats');

async function fix() {
    try {
        await connectMongo();
        console.log("Connected.");

        const targetId = '77094675-4748-4d9b-ab37-5cd134aa9b8f'; // Soumyadip

        // 1. Ensure Allocation Record Exists
        console.log("Fixing SeatAllocation...");
        await SeatAllocation.findOneAndUpdate(
            { application_id: targetId },
            {
                department: 'Computer Science', // Derived from screenshot
                allocation_status: 'ALLOCATED',
                allocation_rank: 2, // Arbitrary valid rank
                updated_at: new Date()
            },
            { upsert: true, new: true }
        );
        console.log("SeatAllocation Upserted.");

        // 2. Update Dept Count
        console.log("Updating Dept Count...");
        await DepartmentSeats.findOneAndUpdate(
            { name: 'Computer Science' },
            { $inc: { occupied_count: 1 } }
        );

        // 3. Ensure App Status is synced (it is already, but safety first)
        await Application.findOneAndUpdate(
            { application_id: targetId },
            { application_status: 'ALLOCATED' }
        );

        console.log("✅ FIXED Soumyadip Singha allocation state.");
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

fix();
