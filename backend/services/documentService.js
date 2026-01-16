const { connectMongo } = require('../config/mongo');
const StudentDocument = require('../models/StudentDocument');
const Application = require('../models/Application');
let uuidv4;
try {
  uuidv4 = require('uuid').v4;
} catch (e) {
  uuidv4 = () => Date.now().toString(36) + Math.random().toString(36).substr(2);
}

async function ensureConnected() {
  await connectMongo();
}

async function uploadDocument(application_id, documentData) {
  await ensureConnected();

  // Verify application exists
  const app = await Application.findOne({ application_id }).lean();
  if (!app) {
    throw new Error('Application not found');
  }

  // Upsert: Replace if exists, Insert if new
  const doc = await StudentDocument.findOneAndUpdate(
    { application_id, document_type: documentData.document_type },
    {
      $set: {
        document_id: uuidv4(), // New ID for the new file version
        file_name: documentData.file_name,
        file_path: documentData.file_path,
        mime_type: documentData.mime_type,
        file_size: documentData.file_size,
        status: 'SUBMITTED', // Reset status on re-upload
        uploaded_at: new Date()
      }
    },
    { new: true, upsert: true }
  );

  // Update application doc_status
  await Application.findOneAndUpdate(
    { application_id },
    { doc_status: 'SUBMITTED', updated_at: new Date() }
  );

  return doc;
}

async function getDocumentsByApplicationId(application_id) {
  await ensureConnected();
  return StudentDocument.find({ application_id }).lean();
}

async function getDocumentsByStatus(status) {
  await ensureConnected();
  return StudentDocument.find({ status }).lean();
}

async function verifyDocument(document_id, status, comments = '') {
  await ensureConnected();

  const doc = await StudentDocument.findOne({ document_id }).lean();
  if (!doc) {
    throw new Error('Document not found');
  }

  const updated = await StudentDocument.findOneAndUpdate(
    { document_id },
    {
      status,
      verification_comments: comments,
      verified_at: new Date(),
      updated_at: new Date()
    },
    { new: true }
  ).lean();

  // Update application doc_status if all docs are verified
  const allDocs = await StudentDocument.find({ application_id: doc.application_id }).lean();
  const allVerified = allDocs.every(d => d.status === 'VERIFIED' || d.status === status);

  if (allVerified) {
    await Application.findOneAndUpdate(
      { application_id: doc.application_id },
      { doc_status: 'VERIFIED', updated_at: new Date() }
    );
  }

  return updated;
}

async function countPendingDocuments() {
  await ensureConnected();
  return StudentDocument.countDocuments({ status: 'PENDING' });
}

async function getVerificationDashboard() {
  await ensureConnected();

  const totalDocs = await StudentDocument.countDocuments({});
  const pendingDocs = await StudentDocument.countDocuments({ status: 'PENDING' });
  const verifiedDocs = await StudentDocument.countDocuments({ status: 'VERIFIED' });
  const rejectedDocs = await StudentDocument.countDocuments({ status: 'REJECTED' });

  const byStatus = await StudentDocument.aggregate([
    { $group: { _id: '$status', count: { $sum: 1 } } }
  ]);

  return {
    totalDocs,
    pendingDocs,
    verifiedDocs,
    rejectedDocs,
    byStatus: byStatus.reduce((acc, cur) => {
      acc[cur._id] = cur.count;
      return acc;
    }, {})
  };
}

async function getVerificationList() {
  await ensureConnected();

  // 1. Get all applications that might need verification (e.g. allocated or submitted)
  // Strict prompt says valid applicants. We'll take all SUBMITTED+
  const applications = await Application.find({
    application_status: { $in: ['SUBMITTED', 'UNDER_REVIEW', 'ALLOCATED', 'WAITLISTED', 'ADMITTED', 'REJECTED'] }
  }).sort({ created_at: -1 }).lean();

  if (!applications.length) return [];

  // 2. Fetch related data (Allocations)
  const appIds = applications.map(a => a.application_id);
  const SeatAllocation = require('../models/SeatAllocation'); // cyclic dep safety
  const allocations = await SeatAllocation.find({ application_id: { $in: appIds } }).lean();

  // Create lookup map
  const allocMap = {};
  allocations.forEach(a => allocMap[a.application_id] = a);

  // 3. Build Result
  const result = applications.map(app => {
    const alloc = allocMap[app.application_id];

    // Determine combined status
    // "doc_status" is on the Application model itself, maintained by upload/verify logic

    return {
      app_id: app.application_id, // Frontend expects 'app_id'
      full_name: `${app.first_name} ${app.last_name}`,
      dept_name: app.department,
      doc_summary_status: app.doc_status || 'PENDING',
      seat_status: alloc ? alloc.allocation_status : 'NOT_ALLOCATED',
      email_status: 'PENDING', // Placeholder, we don't have email log table yet
      email: app.email
    };
  });

  return result;
}

module.exports = {
  uploadDocument,
  getDocumentsByApplicationId,
  getDocumentsByStatus,
  verifyDocument,
  countPendingDocuments,
  getVerificationDashboard,
  getVerificationList
};
