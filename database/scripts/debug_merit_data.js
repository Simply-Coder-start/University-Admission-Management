const path = require('path');
require('dotenv').config({ path: path.join(__dirname, 'backend', '.env') });
const { connectMongo } = require('./backend/config/mongo');
const Application = require('./backend/models/Application');

async function debugData() {
    try {
        await connectMongo();
        console.log("Connected.");

        // Query Test
        console.log("Testing Query...");
        const query = {
            application_status: { $in: ['SUBMITTED', 'UNDER_REVIEW', 'VERIFIED', 'ALLOCATED'] }
        };

        // Log raw collection query if possible, but Mongoose find is easier
        const results = await Application.find(query);
        console.log(`Found ${results.length} matches.`);
        results.forEach(r => console.log(` >> ${r.first_name} [${r.application_status}]`));

        // Check ALL status
        const all = await Application.find({}, 'application_status first_name');
        console.log(`\nAll Apps (${all.length}):`);
        all.forEach(r => console.log(` - ${r.first_name}: ${r.application_status}`));

    } catch (e) {
        console.error(e);
    }
    process.exit();
}

debugData();
