const { connectMongo } = require('../config/mongo');
const EntranceExam = require('../models/EntranceExam');
const Application = require('../models/Application');

async function ensureConnected() {
    await connectMongo();
}

// @desc    Get Entrance Details/Score
// @route   GET /api/entrance/:applicationId
const getEntranceDetails = async (req, res) => {
    try {
        await ensureConnected();
        const { applicationId } = req.params;

        const exam = await EntranceExam.findOne({ application_id: applicationId }).lean();

        if (!exam) {
            // Per instructions: "If !exam, return 404" or we can return empty object if user prefers graceful fail.
            // User Prompt says: if (!exam) return 404 json error.
            // BUT, if we want to show "Not evaluated" in frontend instead of error, maybe we return null score?
            // Let's stick to prompt instruction for "REQUIRED BACKEND LOGIC".
            return res.status(404).json({ error: "Entrance exam not found" });
        }

        res.json(exam);
    } catch (err) {
        console.error("Get Entrance Error:", err);
        res.status(500).json({ error: "Failed to fetch entrance details" });
    }
};

// @desc    Set/Update Entrance Score
// @route   PATCH /api/entrance/:applicationId/score
const updateEntranceScore = async (req, res) => {
    try {
        await ensureConnected();
        const { applicationId } = req.params;
        const { score, exam_date, mode, status } = req.body;

        if (score === undefined && !status) {
            return res.status(400).json({ error: "Score or Status required" });
        }

        // Upsert the exam record
        const updateData = {
            updated_at: new Date()
        };
        if (score !== undefined) updateData.score = parseFloat(score);
        if (exam_date) updateData.exam_date = new Date(exam_date);
        if (mode) updateData.mode = mode;
        if (status) updateData.status = status;
        else if (score !== undefined) updateData.status = 'COMPLETED'; // Auto-complete if score added

        const exam = await EntranceExam.findOneAndUpdate(
            { application_id: applicationId },
            {
                $set: updateData,
                $setOnInsert: { created_at: new Date() }
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        // Sync with Application table (Evaluation Score) for existing read logic in other controllers
        // This maintains backward compatibility while making EntranceExam the authority for this specific module
        await Application.findOneAndUpdate(
            { application_id: applicationId },
            { evaluation_score: score !== undefined ? parseFloat(score) : undefined }
        );

        res.json({ message: "Score updated", exam });
    } catch (err) {
        console.error("Update Entrance Error:", err);
        res.status(500).json({ error: "Failed to update score" });
    }
};

module.exports = {
    getEntranceDetails,
    updateEntranceScore
};
