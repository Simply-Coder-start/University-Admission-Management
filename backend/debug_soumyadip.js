const mongoose = require('mongoose');
require('dotenv').config();
const { connectMongo } = require('./config/mongo');
const SeatAllocation = require('./models/SeatAllocation');
const Application = require('./models/Application');

async function run() {
    try {
        await connectMongo();
        console.log("Connected to Mongo");

        const targetId = '77094675-4748-4d9b-ab37-5cd134aa9b8f'; // Soumyadip

        console.log(`Checking Allocation for ID: ${targetId}`);
        const alloc = await SeatAllocation.findOne({ application_id: targetId }).lean();
        console.log("Allocation Record:", alloc);

        console.log(`Checking Application for ID: ${targetId}`);
        const app = await Application.findOne({ application_id: targetId }).lean();
        console.log("Application Record:", app ? `${app.first_name} ${app.last_name} (${app.application_status})` : "Not Found");

        // Check Count
        const count = await SeatAllocation.countDocuments({});
        console.log(`Total SeatAllocations count: ${count}`);

        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

run();
