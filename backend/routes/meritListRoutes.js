const express = require('express');
const router = express.Router();
const { getMeritList, exportMeritList, generateMeritList } = require('../controllers/meritListController');

// @route   GET /api/merit-list
// @desc    Get Calculated Merit List
router.get('/', getMeritList);

// @route   POST /api/merit-list/generate
// @desc    Generate/Re-generate List
router.post('/generate', generateMeritList);

// @route   GET /api/merit-list/export
// @desc    Download CSV
router.get('/export', exportMeritList);

module.exports = router;
