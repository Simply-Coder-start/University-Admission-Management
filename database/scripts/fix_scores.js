const path = require('path');
require('dotenv').config({ path: path.join(__dirname, 'backend', '.env') });
const { connectMongo } = require('./backend/config/mongo');
const Application = require('./backend/models/Application');

async function fixScores() {
    await connectMongo();
    console.log("Connected. Fixing scores...");

    // Find all applications where score is 0
    const apps = await Application.find({ evaluation_score: 0 });

    console.log(`Found ${apps.length} applicants with Score 0.`);

    let updated = 0;
    for (const app of apps) {
        // We assume in this dev environment that 0 means 'not taken'
        // since we just switched the default to null.
        app.evaluation_score = null;
        await app.save();
        updated++;
    }

    console.log(`Successfully converted ${updated} records from 0 to NULL.`);
    console.log("These should now show as 'Not Attempted' in the UI.");
    process.exit();
}

fixScores();
