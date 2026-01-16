const express = require('express');
const router = express.Router();
const { getFlowState, submitFullApplication } = require('../controllers/admissionFlowController');

// Get current step and status
router.get('/state', getFlowState);

// Full Application Submit
router.post('/submit', submitFullApplication);

module.exports = router;
