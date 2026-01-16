const express = require('express');
const router = express.Router();
const { getKPIs, getDemandChart, getAllocationChart, getRecentActivity } = require('../controllers/dashboardController');

// @route   GET /api/dashboard/kpis
router.get('/kpis', getKPIs);

// @route   GET /api/dashboard/charts/demand
router.get('/charts/demand', getDemandChart);

// @route   GET /api/dashboard/charts/allocation
router.get('/charts/allocation', getAllocationChart);

// @route   GET /api/dashboard/activity
router.get('/activity', getRecentActivity);

module.exports = router;
