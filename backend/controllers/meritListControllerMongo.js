const { connectMongo } = require('../config/mongo');
const meritService = require('../services/meritService');
const applicationService = require('../services/applicationService');

async function ensureConnected() {
  await connectMongo();
}

// @desc    Generate Merit List (from applications)
// @route   POST /api/merit-list/generate
const generateMeritList = async (req, res) => {
  try {
    await ensureConnected();

    const result = await meritService.generateMeritList();

    res.json({
      message: 'Merit list generated successfully',
      meritList: result
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to generate merit list' });
  }
};

// @desc    Get Merit List
// @route   GET /api/merit-list
const getMeritList = async (req, res) => {
  try {
    await ensureConnected();

    const { limit = 100 } = req.query;
    const meritList = await meritService.getMeritList('rank', parseInt(limit));

    // Enrich with applicant details (read from same backend source)
    // READ LOGIC: Join with Seat Allocations (Single Source of Truth)
    const appIds = meritList.map(m => m.application_id);

    // Resolve helper models
    // Ideally this should be in service, but we are fixing 'Read Logic' in controller as per instruction
    const SeatAllocation = require('../models/SeatAllocation');
    const allocations = await SeatAllocation.find({ application_id: { $in: appIds } }).lean();
    const allocMap = {};
    allocations.forEach(sa => allocMap[sa.application_id] = sa.allocation_status);

    const enriched = await Promise.all(
      meritList.map(async (merit) => {
        const app = await applicationService.getApplicationById(merit.application_id);
        const seatStatus = allocMap[merit.application_id];

        // Calculate Age
        let age = 0;
        if (app && app.dob) {
          const dobDate = new Date(app.dob);
          const diff = Date.now() - dobDate.getTime();
          age = Math.floor(diff / (1000 * 60 * 60 * 24 * 365.25));
        }

        return {
          ...merit,
          name: app ? `${app.first_name} ${app.last_name}` : 'Unknown', // Frontend expects 'name'
          applicantName: app ? `${app.first_name} ${app.last_name}` : 'Unknown',
          email: app?.email,
          department: app?.department,
          // Explicitly add seat_status
          seat_status: seatStatus || 'NOT_ALLOCATED',
          // Override eligibility_status if allocated (Visual Consistency)
          eligibility_status: seatStatus === 'ALLOCATED' ? 'ALLOCATED' : merit.eligibility_status,
          // Frontend Map
          entrance_score: merit.evaluation_score,
          board_marks: merit.marks_12th,
          age: age
        };
      })
    );

    // FIXED: Return success wrapper for Frontend
    res.json({
      success: true,
      data: enriched
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch merit list' });
  }
};

// @desc    Get Merit by Application ID
// @route   GET /api/merit-list/:applicationId
const getMeritByApplicationId = async (req, res) => {
  try {
    await ensureConnected();
    const { applicationId } = req.params;

    const merit = await meritService.getMeritByApplicationId(applicationId);

    if (!merit) {
      return res.status(404).json({ error: 'Merit record not found' });
    }

    const app = await applicationService.getApplicationById(applicationId);

    res.json({
      ...merit,
      applicantName: app ? `${app.first_name} ${app.last_name}` : 'Unknown',
      email: app?.email,
      department: app?.department
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch merit record' });
  }
};

// @desc    Update Merit Eligibility
// @route   PATCH /api/merit-list/:applicationId/eligibility
const updateMeritEligibility = async (req, res) => {
  try {
    await ensureConnected();
    const { applicationId } = req.params;
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({ error: 'Status is required' });
    }

    const updated = await meritService.updateMeritEligibility(applicationId, status);

    if (!updated) {
      return res.status(404).json({ error: 'Merit record not found' });
    }

    res.json({
      message: 'Eligibility status updated successfully',
      merit: updated
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update eligibility' });
  }
};

// @desc    Get Merit List Count
// @route   GET /api/merit-list/count
const getMeritListCount = async (req, res) => {
  try {
    await ensureConnected();

    const count = await meritService.countMeritList();
    res.json({ count });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to count merit list' });
  }
};

module.exports = {
  generateMeritList,
  getMeritList,
  getMeritByApplicationId,
  updateMeritEligibility,
  getMeritListCount,
  exportMeritList: async (req, res) => {
    try {
      await ensureConnected();

      // Reuse getMeritList logic to get enriched data efficiently
      // We manually invoke the service logic here since we need the enriched data 
      // (names, departments) which lives in the controller's aggregation logic

      const { limit = 1000 } = req.query; // Higher limit for export
      const meritList = await meritService.getMeritList('rank', parseInt(limit));
      const appIds = meritList.map(m => m.application_id);

      // Fetch Application Details
      const apps = await applicationService.getApplicationsByIds(appIds); // Need to add this helper or fetch all
      // Fallback: Fetch all if helper missing, or iterate (performance tradeoff). 
      // Better: Use Application.find in controller for speed
      const Application = require('../models/Application');
      const appData = await Application.find({ application_id: { $in: appIds } }).lean();
      const appMap = {};
      appData.forEach(a => appMap[a.application_id] = a);

      // Fetch Allocations
      const SeatAllocation = require('../models/SeatAllocation');
      const allocs = await SeatAllocation.find({ application_id: { $in: appIds } }).lean();
      const allocMap = {};
      allocs.forEach(s => allocMap[s.application_id] = s.allocation_status);

      // Build CSV
      let csv = 'Rank,Application ID,Name,Department,12th Marks,Entrance Score,Age,Total Score,Status\n';

      meritList.forEach(m => {
        const app = appMap[m.application_id];
        const status = allocMap[m.application_id] || 'WAITLISTED';

        let age = 0;
        if (app && app.dob) {
          age = Math.floor((Date.now() - new Date(app.dob).getTime()) / (1000 * 60 * 60 * 24 * 365.25));
        }

        const name = app ? `${app.first_name} ${app.last_name}` : 'Unknown';
        const dept = app ? app.department : '-';
        const marks = Number(m.marks_12th || 0).toFixed(2);
        const ent = m.evaluation_score === null ? 'Not Attempted' : m.evaluation_score;

        csv += `${m.rank},${m.application_id},"${name}","${dept}",${marks},${ent},${age},${m.total_score},${status}\n`;
      });

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="merit_list.csv"');
      res.send(csv);

    } catch (err) {
      console.error("Export Error:", err);
      res.status(500).json({ error: 'Failed to export merit list' });
    }
  }
};
