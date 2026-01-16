const express = require('express');
const router = express.Router();
const { getApplicants, createManualApplicant } = require('../controllers/applicantController');

// @route   GET /api/v1/applicants
// @desc    Get filtered and sorted applicants with search
router.get('/', getApplicants);

// @route   POST /api/v1/applicants/manual
// @desc    Create a manual walk-in applicant
router.post('/manual', createManualApplicant);

module.exports = router;
