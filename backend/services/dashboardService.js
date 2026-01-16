const { connectMongo } = require('../config/mongo');
const Application = require('../models/Application');
const MeritList = require('../models/MeritList');
const SeatAllocation = require('../models/SeatAllocation');
const StudentDocument = require('../models/StudentDocument');
const DepartmentSeats = require('../models/DepartmentSeats');

async function ensureConnected() {
  await connectMongo();
}

async function getDashboardStats() {
  await ensureConnected();

  // Count metrics from applications (single source of truth)
  const totalApplicants = await Application.countDocuments({});
  const submittedApps = await Application.countDocuments({
    application_status: 'SUBMITTED'
  });
  const allocatedApps = await Application.countDocuments({
    application_status: 'ALLOCATED'
  });
  const pendingDocStatus = await Application.countDocuments({
    doc_status: 'PENDING'
  });

  // Merit list stats
  const meritCount = await MeritList.countDocuments({});

  // Allocation stats
  const allocatedCount = await SeatAllocation.countDocuments({
    allocation_status: 'ALLOCATED'
  });
  const waitlistedCount = await SeatAllocation.countDocuments({
    allocation_status: 'WAITLISTED'
  });

  // Document stats
  const verifiedDocs = await StudentDocument.countDocuments({
    status: 'VERIFIED'
  });

  // Seat capacity
  const depts = await DepartmentSeats.find({}).lean();
  const totalCapacity = depts.reduce((sum, d) => sum + d.total_seats, 0);
  const occupiedSeats = depts.reduce((sum, d) => sum + d.occupied_count, 0);

  return {
    totalApplicants,
    submittedApps,
    allocatedApps,
    pendingDocStatus,
    meritCount,
    allocatedCount,
    waitlistedCount,
    verifiedDocs,
    totalCapacity,
    occupiedSeats,
    availableSeats: totalCapacity - occupiedSeats
  };
}

async function getRecentApplicants(limit = 10) {
  await ensureConnected();
  return Application.find({})
    .sort({ created_at: -1 })
    .limit(limit)
    .lean();
}

async function getApplicantsByDepartment() {
  await ensureConnected();

  const stats = await Application.aggregate([
    {
      $group: {
        _id: '$department',
        count: { $sum: 1 },
        allocated: {
          $sum: { $cond: [{ $eq: ['$application_status', 'ALLOCATED'] }, 1, 0] }
        },
        pending: {
          $sum: { $cond: [{ $eq: ['$doc_status', 'PENDING'] }, 1, 0] }
        }
      }
    },
    { $sort: { _id: 1 } }
  ]);

  return stats;
}

async function getApplicationStatusBreakdown() {
  await ensureConnected();

  const stats = await Application.aggregate([
    {
      $group: {
        _id: '$application_status',
        count: { $sum: 1 }
      }
    }
  ]);

  return stats.reduce((acc, cur) => {
    acc[cur._id] = cur.count;
    return acc;
  }, {});
}

async function getDocumentStatusBreakdown() {
  await ensureConnected();

  const stats = await Application.aggregate([
    {
      $group: {
        _id: '$doc_status',
        count: { $sum: 1 }
      }
    }
  ]);

  return stats.reduce((acc, cur) => {
    acc[cur._id] = cur.count;
    return acc;
  }, {});
}

async function getSeatAllocationByDepartment() {
  await ensureConnected();

  const stats = await SeatAllocation.aggregate([
    {
      $group: {
        _id: '$department',
        allocated: {
          $sum: { $cond: [{ $eq: ['$allocation_status', 'ALLOCATED'] }, 1, 0] }
        },
        waitlisted: {
          $sum: { $cond: [{ $eq: ['$allocation_status', 'WAITLISTED'] }, 1, 0] }
        }
      }
    },
    { $sort: { _id: 1 } }
  ]);

  return stats;
}

async function getAuditLog(limit = 50) {
  await ensureConnected();

  // Get recent updates from applications
  const recentUpdates = await Application.find({})
    .sort({ updated_at: -1 })
    .limit(limit)
    .lean();

  return recentUpdates.map(app => {
    let actionText = "Updated application status";
    if (app.application_status === 'SUBMITTED') actionText = "New application submitted";
    else if (app.application_status === 'ALLOCATED') actionText = "Seat allocated";
    else if (app.doc_status === 'VERIFIED') actionText = "Documents verified";

    return {
      text: actionText, // Maps to 'text' in frontend
      time: new Date(app.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), // Maps to 'time'
      user: `${app.first_name} ${app.last_name}`, // Maps to 'user'
      entity: 'Application',
      id: app.application_id,
      status: app.application_status
    };
  });
}

module.exports = {
  getDashboardStats,
  getRecentApplicants,
  getApplicantsByDepartment,
  getApplicationStatusBreakdown,
  getDocumentStatusBreakdown,
  getSeatAllocationByDepartment,
  getAuditLog
};
