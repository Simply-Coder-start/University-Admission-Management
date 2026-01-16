const mongoose = require('mongoose');

const EntranceExamSchema = new mongoose.Schema({
    application_id: { type: String, required: true, unique: true, index: true },
    exam_date: Date,
    exam_time: String,
    mode: {
        type: String,
        enum: ['ONLINE', 'OFFLINE'],
        default: 'ONLINE'
    },
    status: {
        type: String,
        enum: ['PENDING', 'COMPLETED', 'SCHEDULED'], // Added SCHEDULED as useful status
        default: 'PENDING'
    },
    score: { type: Number, default: null }, // Nullable to differentiate from 0

    // Timestamps
    created_at: { type: Date, default: Date.now }
}, {
    collection: 'entrance_exams'
});

module.exports = mongoose.model('EntranceExam', EntranceExamSchema);
