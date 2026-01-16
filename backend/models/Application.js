const mongoose = require('mongoose');

const ApplicationSchema = new mongoose.Schema({
  application_id: { type: String, unique: true, index: true, required: true },
  student_id: { type: String, unique: true, sparse: true },

  // Personal Info
  first_name: { type: String, required: true },
  last_name: { type: String, required: true },
  email: { type: String, required: true, index: true },
  phone: { type: String },
  dob: Date,
  gender: String,
  address: String,
  nationality: String,

  // Academic Info
  department: { type: String, required: true, index: true },
  board_10th: String,
  marks_10th: Number,
  board_12th: String,
  marks_12th: Number,
  stream: String,
  passing_year: Number,

  // Application Status
  application_status: {
    type: String,
    enum: ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'ALLOCATED', 'REJECTED', 'WAITLISTED'],
    default: 'SUBMITTED',
    index: true
  },
  doc_status: {
    type: String,
    enum: ['PENDING', 'SUBMITTED', 'VERIFIED', 'REJECTED'],
    default: 'PENDING',
    index: true
  },
  email_status: {
    type: String,
    enum: ['PENDING', 'SENT', 'FAILED'],
    default: 'PENDING',
    index: true
  },
  fee_status: {
    type: String,
    enum: ['PENDING', 'DUE', 'PAID', 'OVERDUE'],
    default: 'PENDING',
    index: true
  },
  current_step: { type: Number, default: 1 },

  // Evaluation Scores
  // Evaluation Scores
  evaluation_score: { type: Number, default: null },
  evaluation_type: String,
  exam_date: Date,

  // Timestamps
  created_at: { type: Date, default: Date.now, index: true },
  updated_at: { type: Date, default: Date.now },
  submitted_at: Date
}, {
  collection: 'applications',
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

ApplicationSchema.index({ application_id: 1, created_at: -1 });

module.exports = mongoose.model('Application', ApplicationSchema);
