const { connectMongo } = require('../config/mongo');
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

async function createApplication(studentData) {
  await ensureConnected();

  const application_id = uuidv4();
  const newApp = new Application({
    application_id,
    student_id: studentData.student_id || application_id,
    first_name: studentData.first_name,
    last_name: studentData.last_name,
    email: studentData.email,
    department: studentData.department,
    phone: studentData.phone,
    dob: studentData.dob,
    gender: studentData.gender,
    address: studentData.address,
    nationality: studentData.nationality,
    board_10th: studentData.board_10th,
    marks_10th: studentData.marks_10th,
    board_12th: studentData.board_12th,
    marks_12th: studentData.marks_12th,
    stream: studentData.stream,
    passing_year: studentData.passing_year,
    evaluation_score: studentData.evaluation_score, // CRITICAL FIX: Save Entrance Score
    evaluation_type: studentData.evaluation_type || 'ENTRANCE_TEST',
    application_status: 'SUBMITTED',
    submitted_at: new Date()
  });

  await newApp.save();
  return newApp;
}

async function getAllApplications(filters = {}) {
  await ensureConnected();
  return Application.find(filters).sort({ created_at: -1 }).lean();
}

async function getApplicationById(application_id) {
  await ensureConnected();
  return Application.findOne({ application_id }).lean();
}

async function updateApplicationStatus(application_id, status) {
  await ensureConnected();
  return Application.findOneAndUpdate(
    { application_id },
    { application_status: status, updated_at: new Date() },
    { new: true }
  ).lean();
}

async function updateDocStatus(application_id, doc_status) {
  await ensureConnected();
  return Application.findOneAndUpdate(
    { application_id },
    { doc_status, updated_at: new Date() },
    { new: true }
  ).lean();
}

async function updateEvaluationScore(application_id, score, type, exam_date) {
  await ensureConnected();
  return Application.findOneAndUpdate(
    { application_id },
    {
      evaluation_score: score,
      evaluation_type: type,
      exam_date,
      updated_at: new Date()
    },
    { new: true }
  ).lean();
}

async function getApplicationsByDepartment(department) {
  await ensureConnected();
  return Application.find({ department }).lean();
}

async function getApplicationsByStatus(status) {
  await ensureConnected();
  return Application.find({ application_status: status }).lean();
}

async function countApplications(filters = {}) {
  await ensureConnected();
  return Application.countDocuments(filters);
}

async function deleteApplication(application_id) {
  await ensureConnected();
  return Application.deleteOne({ application_id });
}

module.exports = {
  createApplication,
  getAllApplications,
  getApplicationById,
  updateApplicationStatus,
  updateDocStatus,
  updateEvaluationScore,
  getApplicationsByDepartment,
  getApplicationsByStatus,
  countApplications,
  deleteApplication
};
