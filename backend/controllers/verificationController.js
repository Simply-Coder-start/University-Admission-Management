const pool = require('../config/db');

// @desc    Get Verification Dashboard Data
// @route   GET /api/verification/list
const getVerificationList = async (req, res) => {
    try {
        const { rows } = await pool.query(`SELECT * FROM view_verification_dashboard ORDER BY app_id DESC`);
        res.json(rows);
    } catch (err) {
        // Zero State
        res.json([]);
    }
};

// @desc    Approve Verification
// @route   POST /api/verification/approve
const approveVerification = async (req, res) => {
    // ... Real Logic ...
    res.status(500).json({ error: "DB Required" });
};

// @desc    Reject Verification
// @route   POST /api/verification/reject
const rejectVerification = async (req, res) => {
    res.status(500).json({ error: "DB Required" });
};

// @desc    Send Admission Offer
// @route   POST /api/communication/send-offer
const sendOffer = async (req, res) => {
    res.status(500).json({ error: "DB Required" });
};

module.exports = { getVerificationList, approveVerification, rejectVerification, sendOffer };
