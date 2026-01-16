const { connectMongo } = require('../config/mongo');
const MeritList = require('../models/MeritList');
const SeatAllocation = require('../models/SeatAllocation');
const Application = require('../models/Application');
const DepartmentSeats = require('../models/DepartmentSeats');

async function ensureConnected() {
  await connectMongo();
}

async function runAllocation() {
  await ensureConnected();

  // Delete old allocations
  await SeatAllocation.deleteMany({});

  // Get merit list sorted by rank
  const meritList = await MeritList.find({ eligibility_status: 'ELIGIBLE' })
    .sort({ rank: 1 }).lean();

  if (meritList.length === 0) {
    return { allocated: 0, waitlisted: 0, rejected: 0, errors: 0 };
  }

  // Initialize department capacity tracking
  const deptCapacity = {};
  let depts = await DepartmentSeats.find({}).lean();

  // SEED Defaults if empty
  if (depts.length === 0) {
    const defaultDepts = [
      { id: 1, name: 'Computer Science', total_seats: 60, occupied_count: 0 },
      { id: 2, name: 'Mechanical', total_seats: 60, occupied_count: 0 },
      { id: 3, name: 'Civil', total_seats: 60, occupied_count: 0 }
    ];
    await DepartmentSeats.insertMany(defaultDepts);
    depts = defaultDepts;
  }

  for (const dept of depts) {
    deptCapacity[dept.name] = {
      total: dept.total_seats,
      allocated: 0
    };
  }

  let allocated = 0, waitlisted = 0, rejected = 0;

  for (const merit of meritList) {
    // Get application to find department
    const app = await Application.findOne({ application_id: merit.application_id }).lean();

    if (!app) {
      rejected++;
      continue;
    }

    const dept = app.department;

    if (!deptCapacity[dept]) {
      deptCapacity[dept] = { total: 60, allocated: 0 };
    }

    let allocationStatus, rank;

    if (deptCapacity[dept].allocated < deptCapacity[dept].total) {
      allocationStatus = 'ALLOCATED';
      deptCapacity[dept].allocated++;
      allocated++;
      rank = deptCapacity[dept].allocated;
    } else {
      allocationStatus = 'WAITLISTED';
      waitlisted++;
    }

    // Create seat allocation record
    const seatAlloc = new SeatAllocation({
      application_id: merit.application_id,
      department: dept,
      allocation_status: allocationStatus,
      allocation_rank: rank
    });

    await seatAlloc.save();

    // Update application status
    await Application.findOneAndUpdate(
      { application_id: merit.application_id },
      { application_status: allocationStatus, updated_at: new Date() }
    );
  }

  // Update department seat counts
  for (const [deptName, info] of Object.entries(deptCapacity)) {
    await DepartmentSeats.findOneAndUpdate(
      { name: deptName },
      { occupied_count: info.allocated, updated_at: new Date() }
    );
  }

  // Trigger Notification
  try {
    const { createNotification } = require('../controllers/notificationController');
    await createNotification({
      title: 'Allocation Complete',
      message: `Auto-allocation finished: ${allocated} allocated, ${waitlisted} waitlisted.`,
      type: 'success',
      recipient_role: 'admin',
      link: '/seatallocation.html'
    });
  } catch (e) { console.error('Notif Error', e); }

  return { allocated, waitlisted, rejected, errors: 0 };
}

async function getAllAllocations(filters = {}) {
  await ensureConnected();
  return SeatAllocation.find(filters).lean();
}

async function getAllocationByApplicationId(application_id) {
  await ensureConnected();
  return SeatAllocation.findOne({ application_id }).lean();
}

async function getAllocationsByDepartment(department) {
  await ensureConnected();
  return SeatAllocation.find({ department }).lean();
}

async function getAllocationsByStatus(status) {
  await ensureConnected();
  return SeatAllocation.find({ allocation_status: status }).lean();
}

async function countAllocations(filters = {}) {
  await ensureConnected();
  return SeatAllocation.countDocuments(filters);
}

async function updateAllocationStatus(application_id, status) {
  await ensureConnected();
  return SeatAllocation.findOneAndUpdate(
    { application_id },
    { allocation_status: status, updated_at: new Date() },
    { new: true }
  ).lean();
}

async function getDepartmentStats() {
  await ensureConnected();

  // Ensure defaults exist (same logic as runAllocation just in case)
  const count = await DepartmentSeats.countDocuments({});
  if (count === 0) {
    const defaultDepts = [
      { id: 1, name: 'Computer Science', total_seats: 60, occupied_count: 0 },
      { id: 2, name: 'Mechanical', total_seats: 60, occupied_count: 0 },
      { id: 3, name: 'Civil', total_seats: 60, occupied_count: 0 }
    ];
    await DepartmentSeats.insertMany(defaultDepts);
  }

  const depts = await DepartmentSeats.find({}).lean();

  // Format for frontend
  return depts.map(d => {
    // Calculate derived stats
    const available = d.total_seats - d.occupied_count;
    const fillPercent = Math.round((d.occupied_count / d.total_seats) * 100);

    // Waiting list count - need to query SeatAllocation for 'WAITLISTED' in this Dept
    // This is async inside map, so we'll do it differently or just return 0 for now to keep it fast, 
    // OR we can fetch all waitlisted counts separately.
    // For now let's just use the stored stats. Waitlist count is not stored on Dept model.
    // We will do a separate aggregation if needed, but let's stick to the model data + simple calculation.

    return {
      department: d.name,
      totalSeats: d.total_seats,
      allocated: d.occupied_count,
      available: available,
      waitingList: 0, // Placeholder, needs separate query if critical, or add field to Dept model
      fillPercentage: fillPercent,
      progressWidth: `${fillPercent}%`
    };
  });
}

// Helper to enrich with waitlist count (optional, but better accuracy)
// We will modify the export to include this better version
async function getDepartmentStatsWithWaitlist() {
  await ensureConnected();
  const stats = await getDepartmentStats();

  const waitlistCounts = await SeatAllocation.aggregate([
    { $match: { allocation_status: 'WAITLISTED' } },
    { $group: { _id: '$department', count: { $sum: 1 } } }
  ]);

  const waitlistMap = {};
  waitlistCounts.forEach(w => waitlistMap[w._id] = w.count);

  return stats.map(s => ({
    ...s,
    waitingList: waitlistMap[s.department] || 0
  }));
}

// @desc    Manual Allocation (Single Student)
// @access  Internal Use (called by Controller)
async function manualAllocation(application_id) {
  await ensureConnected();

  // 1. Get Application Details
  const app = await Application.findOne({ application_id });
  if (!app) throw new Error('Application not found');
  const dept = app.department;

  // 2. Check Department Capacity
  // Fetch current occupied count to determine rank
  const deptSeat = await DepartmentSeats.findOne({ name: dept });
  let rank = 1;
  if (deptSeat) {
    rank = deptSeat.occupied_count + 1;
  } else {
    // Should verify if dept exists or create default? 
    // Assuming dept exists per initialization logic elsewhere
  }

  // 3. Upsert Seat Allocation Record
  // If exists, update status. If new, create.
  await SeatAllocation.findOneAndUpdate(
    { application_id },
    {
      department: dept,
      allocation_status: 'ALLOCATED',
      allocation_rank: rank,
      updated_at: new Date()
    },
    { upsert: true, new: true }
  );

  // 4. Update Application Status
  await Application.findOneAndUpdate(
    { application_id },
    { application_status: 'ALLOCATED', current_step: 4, updated_at: new Date() }
  );

  // 5. Update Merit List Status (if exists)
  await MeritList.findOneAndUpdate(
    { application_id },
    { eligibility_status: 'ALLOCATED' } // Or whatever status Merit uses? prompt says "ALLOCATED"
  );

  // 6. Update Department Seat Count
  if (deptSeat) {
    await DepartmentSeats.findOneAndUpdate(
      { name: dept },
      { $inc: { occupied_count: 1 } }
    );
  }

  return { success: true, message: 'Manual allocation complete' };
}

module.exports = {
  runAllocation,
  getAllAllocations,
  getAllocationByApplicationId,
  getAllocationsByDepartment,
  getAllocationsByStatus,
  countAllocations,
  updateAllocationStatus,
  getDepartmentStats: getDepartmentStatsWithWaitlist,
  manualAllocation
};
