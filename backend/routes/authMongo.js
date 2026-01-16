const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');

// Bypass pool.connect - use minimal auth for Mongo
const SECRET = process.env.JWT_SECRET || 'test-secret-key';

// @desc    Dummy auth for Mongo (no DB check, just token gen)
// @route   POST /api/auth/login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        if (!email || !password) {
            return res.status(400).json({ error: "Email and password required" });
        }

        // Generate token without DB check (Mongo is single source)
        const token = jwt.sign({ email }, SECRET, { expiresIn: '7d' });
        
        return res.status(200).json({
            success: true,
            token,
            message: 'Logged in successfully'
        });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

// @desc    Start Application (generates application ID)
// @route   POST /api/auth/start-application
router.post('/start-application', async (req, res) => {
    try {
        const { email } = req.body;
        
        if (!email) {
            return res.status(400).json({ error: "Email required" });
        }

        // Generate application_id
        const applicationId = uuidv4();
        
        return res.status(200).json({
            success: true,
            applicationId,
            message: 'Application started',
            email
        });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

module.exports = router;
