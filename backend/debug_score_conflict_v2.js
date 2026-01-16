const path = require('path');
// Point to the backend .env, assuming we run this from inside backend/
require('dotenv').config({ path: path.join(__dirname, '.env') });
const { connectMongo } = require('./config/mongo');
const Application = require('./models/Application');
const mongoose = require('mongoose');

// Define generic schema for EntranceExam since we might not have the file model handy or want raw access
const EntranceExamSchema = new mongoose.Schema({
    application_id: String,
    score: Number,
    status: String
}, { collection: 'entrance_exams' });
const EntranceExam = mongoose.model('EntranceExam_Debug', EntranceExamSchema);

async function debugScores() {
    await connectMongo();
    console.log("--- DEBUGGING SCORES ---");

    const apps = await Application.find({}, 'application_id first_name last_name evaluation_score').lean();
    const exams = await EntranceExam.find({}).lean();
    const examMap = {};
    exams.forEach(e => examMap[e.application_id] = e.score);

    console.log(String("Name").padEnd(20) + String("App ID").padEnd(25) + String("App.eval_score").padEnd(20) + String("EntranceExam.score").padEnd(20));
    console.log("-".repeat(85));

    for (const app of apps) {
        const examScore = examMap[app.application_id];
        console.log(
            `${app.first_name} ${app.last_name}`.padEnd(20) +
            String(app.application_id).padEnd(25) +
            String(app.evaluation_score).padEnd(20) +
            String(examScore).padEnd(20)
        );
    }

    process.exit();
}

debugScores();
