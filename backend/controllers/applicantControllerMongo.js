const { connectMongo } = require('../config/mongo');
const applicationService = require('../services/applicationService');

async function ensureConnected() {
  await connectMongo();
}

// @desc    Get All Applicants
// @route   GET /api/applicants
const getAllApplicants = async (req, res) => {
  try {
    await ensureConnected();

    const { status, doc_status, department, search, min_score, limit = 100, page = 1 } = req.query;
    const skip = (page - 1) * limit;
    const filters = {};

    if (status) filters.application_status = status;
    if (doc_status) filters.doc_status = doc_status;
    if (department) filters.department = department;

    if (min_score) {
      // Check both potential score fields
      filters.$or = [
        { evaluation_score: { $gte: parseFloat(min_score) } },
        { marks_12th: { $gte: parseFloat(min_score) } }
      ];
    }

    if (search) {
      const regex = new RegExp(search, 'i');
      filters.$or = [
        { first_name: regex },
        { last_name: regex },
        { email: regex },
        { application_id: regex }
      ];
    }

    const applicants = await applicationService.getAllApplications(filters);

    // READ LOGIC: Join with Seat Allocations (Single Source of Truth)
    const appIds = applicants.map(a => a.application_id);
    const SeatAllocation = require('../models/SeatAllocation');
    const allocations = await SeatAllocation.find({ application_id: { $in: appIds } }).lean();
    const allocMap = {};
    allocations.forEach(sa => allocMap[sa.application_id] = sa.allocation_status);

    // Map to match frontend expectations (SQL-like aliases)
    const mappedApplicants = applicants.map(app => {
      // Authoritative Status Overwrite (Strict Single Source of Truth)
      let authoritativeStatus = app.application_status;
      const seatStatus = allocMap[app.application_id];

      if (seatStatus === 'ALLOCATED') {
        authoritativeStatus = 'ALLOCATED';
      } else {
        // If SeatAllocation says NOT allocated (or missing), we MUST NOT show ALLOCATED
        // even if the application table has stale data.
        if (authoritativeStatus === 'ALLOCATED') {
          authoritativeStatus = 'VERIFIED'; // Revert to pre-allocation state to show truth
        }
      }

      return {
        ...app,
        // Frontend expects these specific keys:
        application_uuid: app.application_id,
        dept_name: app.department,
        app_status: authoritativeStatus,
        merit_score: app.evaluation_score || app.marks_12th || 0,
        entrance_score: app.evaluation_score, // Explicit raw score
        avatar_url: `https://ui-avatars.com/api/?name=${app.first_name}+${app.last_name}&background=random`
      };
    });

    const paginated = mappedApplicants.slice(skip, skip + limit);

    res.json({
      success: true,
      data: paginated,
      meta: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: applicants.length,
        pages: Math.ceil(applicants.length / limit)
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch applicants' });
  }
};

// @desc    Get Applicant by ID
// @route   GET /api/applicants/:id
const getApplicantById = async (req, res) => {
  try {
    await ensureConnected();
    const { id } = req.params;

    const applicant = await applicationService.getApplicationById(id);

    if (!applicant) {
      return res.status(404).json({ error: 'Applicant not found' });
    }

    res.json(applicant);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch applicant' });
  }
};

// @desc    Create New Applicant (Application)
// @route   POST /api/applicants
// @desc    Create New Applicant (Application)
// @route   POST /api/applicants
const createApplicant = async (req, res) => {
  try {
    await ensureConnected();

    let data = req.body;

    // Handle nested payload structure (from application_form.html)
    if (data.personal || data.academic) {
      data = {
        first_name: data.personal?.firstName,
        last_name: data.personal?.lastName,
        email: data.personal?.email,
        phone: data.personal?.phone,
        dob: data.personal?.dob,
        gender: data.personal?.gender,
        address: data.personal?.address,
        department: data.academic?.department,
        board_12th: data.academic?.board,
        marks_12th: data.academic?.percentage,
        evaluation_score: data.entrance?.score,
        // Map other fields if necessary
        first_name: data.personal?.firstName || data.first_name,
        last_name: data.personal?.lastName || data.last_name,
        // ... spread existing top-level keys as fallback
        ...data
      };
      // Cleanup overlaps if needed, but the explicit assignment above handles the core mapping
      if (data.personal && data.personal.firstName) data.first_name = data.personal.firstName;
      if (data.personal && data.personal.lastName) data.last_name = data.personal.lastName;
      if (data.personal && data.personal.email) data.email = data.personal.email;
      if (data.personal && data.personal.phone) data.phone = data.personal.phone;
      if (data.personal && data.personal.dob) data.dob = data.personal.dob;
      if (data.personal && data.personal.gender) data.gender = data.personal.gender;
      if (data.personal && data.personal.address) data.address = data.personal.address;

      if (data.academic && data.academic.department) data.department = data.academic.department;
      if (data.academic && data.academic.board) data.board_12th = data.academic.board;
      if (data.academic && data.academic.percentage) data.marks_12th = data.academic.percentage;

      if (data.entrance && data.entrance.score) data.evaluation_score = data.entrance.score;
    }

    const {
      first_name,
      last_name,
      email,
      phone,
      department,
      dob,
      gender,
      address,
      nationality,
      board_10th,
      marks_10th,
      board_12th,
      marks_12th,
      stream,
      passing_year,
      evaluation_score
    } = data;

    // Validation
    console.log("Create App Payload:", { first_name, last_name, email, department }); // Debug Log

    if (!first_name || !email || !department) {
      console.log("Missing fields:", { first_name, last_name, email, department });
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Default last_name if missing (Handle Mononyms)
    const finalLastName = last_name || '.';

    const applicant = await applicationService.createApplication({
      first_name,
      last_name: finalLastName,
      email,
      phone,
      department,
      dob,
      gender,
      address,
      nationality,
      board_10th,
      marks_10th,
      board_12th,
      marks_12th,
      stream,
      passing_year,
      evaluation_score: evaluation_score !== undefined ? evaluation_score : null
    });

    res.status(201).json({
      success: true, // Frontend expects success: true
      message: 'Application created successfully',
      application_id: applicant.application_id, // Frontend expects applicationId (?) check frontend
      applicationId: applicant.application_id, // Add alias to be safe
      applicant
    });

    // Trigger Notification
    try {
      const { createNotification } = require('./notificationController');
      await createNotification({
        title: 'New Application',
        message: `${first_name} ${finalLastName} applied for ${department} Dept.`,
        type: 'info',
        recipient_role: 'admin',
        link: '/applicants.html'
      });
    } catch (e) { console.error('Notif Error', e); }
  } catch (err) {
    console.error("Create Applicant Error:", err);
    res.status(500).json({ error: 'Failed to create application' });
  }
};

// @desc    Update Applicant Status
// @route   PATCH /api/applicants/:id/status
const updateApplicantStatus = async (req, res) => {
  try {
    await ensureConnected();
    const { id } = req.params;
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({ error: 'Status is required' });
    }

    // SPECIAL HANDLING: If status is 'ALLOCATED', it counts as a Manual Seat Allocation
    // Must trigger the full allocation logic (SeatAllocation, DepartmentSeats, etc.)
    if (status === 'ALLOCATED') {
      const allocationService = require('../services/allocationService');
      await allocationService.manualAllocation(id); // This already updates Application status to 'ALLOCATED'

      // Re-fetch updated applicant to return
      const updated = await applicationService.getApplicationById(id);
      return res.json({
        message: 'Manual allocation successful (Global Sync)',
        applicant: updated
      });
    }

    // Normal Status Update
    const updated = await applicationService.updateApplicationStatus(id, status);

    if (!updated) {
      return res.status(404).json({ error: 'Applicant not found' });
    }

    res.json({
      message: 'Status updated successfully',
      applicant: updated
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update status: ' + err.message });
  }
};

// @desc    Update Document Status
// @route   PATCH /api/applicants/:id/doc-status
const updateDocStatus = async (req, res) => {
  try {
    await ensureConnected();
    const { id } = req.params;
    const { doc_status } = req.body;

    if (!doc_status) {
      return res.status(400).json({ error: 'doc_status is required' });
    }

    const updated = await applicationService.updateDocStatus(id, doc_status);

    if (!updated) {
      return res.status(404).json({ error: 'Applicant not found' });
    }

    res.json({
      message: 'Document status updated successfully',
      applicant: updated
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update document status' });
  }
};

// @desc    Update Evaluation Score
// @route   PATCH /api/applicants/:id/evaluation
const updateEvaluationScore = async (req, res) => {
  try {
    await ensureConnected();
    const { id } = req.params;
    const { score, type, exam_date } = req.body;

    if (score === undefined || score === null) {
      return res.status(400).json({ error: 'Score is required' });
    }

    const updated = await applicationService.updateEvaluationScore(id, score, type, exam_date);

    if (!updated) {
      return res.status(404).json({ error: 'Applicant not found' });
    }

    res.json({
      message: 'Evaluation score updated successfully',
      applicant: updated
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update evaluation score' });
  }
};

// @desc    Delete Applicant
// @route   DELETE /api/applicants/:id
const deleteApplicant = async (req, res) => {
  try {
    await ensureConnected();
    const { id } = req.params;

    const result = await applicationService.deleteApplication(id);

    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Applicant not found' });
    }

    res.json({ message: 'Applicant deleted successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete applicant' });
  }
};

// @desc    Get Applicants Count
// @route   GET /api/applicants/count
const getApplicantsCount = async (req, res) => {
  try {
    await ensureConnected();

    const { status, department } = req.query;
    const filters = {};

    if (status) filters.application_status = status;
    if (department) filters.department = department;

    const count = await applicationService.countApplications(filters);
    res.json({ count });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to count applicants' });
  }
};

module.exports = {
  getAllApplicants,
  getApplicantById,
  createApplicant,
  updateApplicantStatus,
  updateDocStatus,
  updateEvaluationScore,
  deleteApplicant,
  getApplicantsCount
};
