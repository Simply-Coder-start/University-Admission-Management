const { connectMongo } = require('../config/mongo');
const allocationService = require('../services/allocationService');
const applicationService = require('../services/applicationService');

async function ensureConnected() {
  await connectMongo();
}

// @desc    Run Seat Allocation (from merit list)
// @route   POST /api/allocation/run
const runAllocation = async (req, res) => {
  try {
    await ensureConnected();

    const result = await allocationService.runAllocation();

    // Trigger Notification
    const { createNotification } = require('./notificationController');
    await createNotification({
      title: 'Allocation Cycle Completed',
      message: `Automated seat allocation run completed.`,
      type: 'info',
      recipient_role: 'admin',
      link: '/seatallocation.html'
    });

    res.json({
      message: 'Seat allocation completed successfully',
      allocation: result
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to run allocation' });
  }
};

// ... (skipping unchanged functions) ...

// @desc    Manual Allocation
// @route   POST /api/allocation/manual
const manualAllocation = async (req, res) => {
  try {
    await ensureConnected();
    const { applicationId } = req.body;

    if (!applicationId) {
      return res.status(400).json({ error: 'applicationId is required' });
    }

    const result = await allocationService.manualAllocation(applicationId);

    // Trigger Notification
    const { createNotification } = require('./notificationController');
    await createNotification({
      title: 'Seat Allocated Manually',
      message: `Seat allocated manually for Application: ${applicationId}`,
      type: 'success',
      recipient_role: 'admin',
      link: '/seatallocation.html'
    });

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to manually allocate: ' + err.message });
  }
};
// @route   GET /api/allocation
const getAllAllocations = async (req, res) => {
  try {
    await ensureConnected();

    const { status, limit = 100, skip = 0 } = req.query;

    // 1. Fetch Merit List (Base Candidates)
    const MeritList = require('../models/MeritList');
    // Fetch all to ensure we have the complete picture for the dashboard
    let meritList = await MeritList.find({}).sort({ rank: 1 }).lean();

    // 2. Fetch Existing Allocations
    const allocations = await allocationService.getAllAllocations({});
    const allocMap = {};
    allocations.forEach(a => allocMap[a.application_id] = a);

    // 3. Merge Data
    let merged = await Promise.all(meritList.map(async (merit) => {
      const alloc = allocMap[merit.application_id];
      const app = await applicationService.getApplicationById(merit.application_id);

      const currentStatus = alloc ? alloc.allocation_status : 'PENDING';
      const currentDept = alloc ? alloc.department : (app ? app.department : 'Unknown');

      return {
        id: merit.application_id, // Frontend Key
        application_id: merit.application_id,
        rank: merit.rank, // Merit Rank
        allocation_rank: alloc ? alloc.allocation_rank : '-',

        full_name: app ? `${app.first_name} ${app.last_name}` : 'Unknown',
        department_name: currentDept,
        merit_score: merit.total_score,
        status: currentStatus,

        // Compat fields
        applicantName: app ? `${app.first_name} ${app.last_name}` : 'Unknown',
        email: app?.email
      };
    }));

    // 4. Filter
    if (status) {
      merged = merged.filter(m => m.status === status);
    }

    // 5. Paginate
    const paginated = merged.slice(parseInt(skip), parseInt(skip) + parseInt(limit));

    res.json(paginated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch allocations' });
  }
};

// @desc    Get Allocation by Application ID
// @route   GET /api/allocation/:applicationId
const getAllocationByApplicationId = async (req, res) => {
  try {
    await ensureConnected();
    const { applicationId } = req.params;

    const allocation = await allocationService.getAllocationByApplicationId(applicationId);

    if (!allocation) {
      return res.status(404).json({ error: 'Allocation record not found' });
    }

    const app = await applicationService.getApplicationById(applicationId);

    res.json({
      ...allocation,
      applicantName: app ? `${app.first_name} ${app.last_name}` : 'Unknown',
      email: app?.email
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch allocation' });
  }
};

// @desc    Get Allocations by Department
// @route   GET /api/allocation/department/:dept
const getAllocationsByDepartment = async (req, res) => {
  try {
    await ensureConnected();
    const { dept } = req.params;
    const { status } = req.query;

    const filters = { department: dept };
    if (status) filters.allocation_status = status;

    const allocations = await allocationService.getAllAllocations(filters);

    res.json(allocations);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch department allocations' });
  }
};

// @desc    Get Allocations by Status
// @route   GET /api/allocation/status/:status
const getAllocationsByStatus = async (req, res) => {
  try {
    await ensureConnected();
    const { status } = req.params;

    const allocations = await allocationService.getAllocationsByStatus(status);
    res.json(allocations);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch allocations by status' });
  }
};

// @desc    Get Allocation Count
// @route   GET /api/allocation/count
const getAllocationCount = async (req, res) => {
  try {
    await ensureConnected();

    const { status, department } = req.query;
    const filters = {};

    if (status) filters.allocation_status = status;
    if (department) filters.department = department;

    const count = await allocationService.countAllocations(filters);
    res.json({ count });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to count allocations' });
  }
};

// @desc    Get Department Stats
// @route   GET /api/allocation/stats
const getDepartmentStats = async (req, res) => {
  try {
    await ensureConnected();
    const stats = await allocationService.getDepartmentStats();
    res.json(stats);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch department stats' });
  }
};



module.exports = {
  runAllocation,
  getAllAllocations,
  getAllocationByApplicationId,
  getAllocationsByDepartment,
  getAllocationsByStatus,
  getAllocationCount,
  getDepartmentStats,
  manualAllocation
};
