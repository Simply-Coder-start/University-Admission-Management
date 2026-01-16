const mongoose = require('mongoose');

const MeritListSchema = new mongoose.Schema({
  application_id: { type: String, required: true, unique: true, index: true },
  rank: { type: Number, required: true, index: true },
  previous_rank: { type: Number, default: 0 },
  total_score: { type: Number, required: true },
  marks_10th: Number,
  marks_12th: Number,
  evaluation_score: Number,
  eligibility_status: { type: String, default: 'ELIGIBLE', enum: ['ELIGIBLE', 'INELIGIBLE'] },
  created_at: { type: Date, default: Date.now, index: true }
}, { collection: 'merit_list' });

MeritListSchema.index({ rank: 1, application_id: 1 });

module.exports = mongoose.model('MeritList', MeritListSchema);
