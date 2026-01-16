const express = require('express');
const router = express.Router();
const { getSeatStats, getAllocationList, runAllocation, allocateManual } = require('../controllers/allocationController');

// @route   GET /api/allocation/stats
// @desc    Get Department Card Stats (Available, Waitlist, etc.)
router.get('/stats', getSeatStats);

// @route   GET /api/allocation/list
// @desc    Get Merit Weighted List
router.get('/list', getAllocationList);

// @route   POST /api/allocation/run-cycle
// @desc    Trigger "Merit-Based Saturation" Auto-Allocation
router.post('/run-cycle', runAllocation);

// @route   POST /api/allocation/manual
// @desc    Manually allocate a seat to a specific applicant
router.post('/manual', allocateManual);

module.exports = router;
