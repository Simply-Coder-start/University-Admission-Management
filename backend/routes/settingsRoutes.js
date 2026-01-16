const express = require('express');
const router = express.Router();
const {
    getSystemSettings,
    updateSystemSettings,
    updateSeats,
    updateTimeline
} = require('../controllers/settingsController');

// @route   GET /api/admin/system-settings
router.get('/system-settings', getSystemSettings);

// @route   PATCH /api/admin/system-settings
// @desc    Update Toggles (Email, Auto Allocation)
router.patch('/system-settings', updateSystemSettings);

// @route   PUT /api/admin/seats
// @desc    Update Seat Capacity (Transactional)
router.put('/seats', updateSeats);

// @route   PUT /api/admin/timeline
// @desc    Update Admission Timeline Dates
router.put('/timeline', updateTimeline);

module.exports = router;
