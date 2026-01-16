const mongoose = require('mongoose');

const StudentDocumentSchema = new mongoose.Schema({
  document_id: { type: String, unique: true, index: true },
  application_id: { type: String, required: true, index: true },
  document_type: { type: String, required: true },
  file_name: String,
  file_path: String,
  mime_type: String,
  file_size: Number,
  
  status: { 
    type: String, 
    enum: ['PENDING', 'SUBMITTED', 'VERIFIED', 'REJECTED'],
    default: 'PENDING',
    index: true
  },
  verification_comments: String,
  verified_by: String,
  
  uploaded_at: { type: Date, default: Date.now },
  verified_at: Date,
  updated_at: { type: Date, default: Date.now }
}, { 
  collection: 'student_documents',
  timestamps: { createdAt: 'uploaded_at', updatedAt: 'updated_at' }
});

StudentDocumentSchema.index({ application_id: 1, status: 1 });

module.exports = mongoose.model('StudentDocument', StudentDocumentSchema);
