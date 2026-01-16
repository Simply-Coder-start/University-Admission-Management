const path = require('path');
require('dotenv').config({ path: path.join(__dirname, 'backend', '.env') });
const { connectMongo } = require('./backend/config/mongo');
const Application = require('./backend/models/Application');
const MeritList = require('./backend/models/MeritList');

async function debugData() {
    await connectMongo();

    console.log("--- APPLICATIONS ---");
    const apps = await Application.find({}, 'first_name last_name application_status email');
    apps.forEach(a => console.log(`[APP] ${a.first_name} ${a.last_name} (${a.email}) - ${a.application_status}`));

    console.log("\n--- MERIT LIST ---");
    const merits = await MeritList.find({}, 'application_id total_score rank');
    console.log(`Total Merits: ${merits.length}`);

    // Cross reference
    const meritAppIds = merits.map(m => m.application_id);
    const missing = apps.filter(a => !meritAppIds.includes(a.application_id));

    console.log("\n--- MISSING FROM MERIT LIST ---");
    missing.forEach(m => console.log(`[MISSING] ${m.first_name} ${m.last_name}`));

    process.exit();
}

debugData();
