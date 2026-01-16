const express = require('express');
const router = express.Router();
const { getVerificationList, approveVerification, rejectVerification, sendOffer } = require('../controllers/verificationController');

// @route   GET /api/verification/list
router.get('/list', getVerificationList);

// @route   POST /api/verification/approve
router.post('/approve', approveVerification);

// @route   POST /api/verification/reject
router.post('/reject', rejectVerification);

// @route   POST /api/communication/send-offer
// Note: This matches the verification module prompt req
router.post('/send-offer', sendOffer);

module.exports = router;
