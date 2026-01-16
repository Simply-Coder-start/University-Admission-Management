const mongoose = require('mongoose');
require('dotenv').config();
const { connectMongo } = require('./config/mongo');
const SeatAllocation = require('./models/SeatAllocation');
const Application = require('./models/Application');

async function run() {
    try {
        await connectMongo();
        console.log("Connected to Mongo");

        console.log("--- SEAT ALLOCATIONS ---");
        const allocations = await SeatAllocation.find({}).lean();
        console.log(`Found ${allocations.length} allocations`);

        for (const alloc of allocations) {
            console.log(`Alloc: AppID=${alloc.application_id}, Status=${alloc.allocation_status}, Dept=${alloc.department}`);
            const app = await Application.findOne({ application_id: alloc.application_id }).lean();
            if (app) {
                console.log(`   -> LINKED APP: Name=${app.first_name} ${app.last_name}, AppID=${app.application_id}`);
            } else {
                console.log(`   -> LINKED APP: NONE (Orphaned Allocation)`);
            }
        }

        console.log("\n--- APPLICATIONS WITH NAME 'John' ---");
        const johns = await Application.find({ first_name: /John/i }).lean();
        johns.forEach(j => console.log(`John: ${j.first_name} ${j.last_name} (${j.application_id})`));

        console.log("\n--- APPLICATIONS WITH NAME 'Soumyadip' ---");
        const soums = await Application.find({ first_name: /Soumyadip/i }).lean();
        soums.forEach(s => console.log(`Soumyadip: ${s.first_name} ${s.last_name} (${s.application_id})`));

        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

run();
