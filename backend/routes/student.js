const express = require('express');
const router = express.Router();

// Mock Data for Student Overview
router.get('/profile', (req, res) => {
    res.json({
        name: "Alex Sterling",
        roll_no: "CS-2024-88",
        dept: "Computer Science",
        semester: 6,
        cgpa: 3.8,
        attendance: 85,
        fees_pending: 1250
    });
});

module.exports = router;
