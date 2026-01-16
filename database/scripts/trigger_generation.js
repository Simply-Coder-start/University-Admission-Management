const path = require('path');
require('dotenv').config({ path: path.join(__dirname, 'backend', '.env') });
const { generateMeritList } = require('./backend/services/meritService');

async function run() {
    console.log("Generating Merit List...");
    const result = await generateMeritList();
    console.log("Result:", result);
    process.exit();
}

run();
