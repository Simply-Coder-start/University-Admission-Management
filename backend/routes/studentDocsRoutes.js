const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { getDocumentTypes, getStudentDocStatus, uploadDocument } = require('../controllers/studentDocumentsController');

// Multer Storage Engine
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'storage/uploads/'); // Ensure this exists via controller logic
    },
    filename: function (req, file, cb) {
        // Unique Name: AppId-TypeId-Timestamp-Ext
        // We need fields from body, but multer processes file first? 
        // Strategy: Use generic unique name, controller saves path.
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

// File Filter
const fileFilter = (req, file, cb) => {
    const allowed = /pdf|jpg|jpeg|png/;
    const extname = allowed.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowed.test(file.mimetype);

    if (extname && mimetype) {
        return cb(null, true);
    } else {
        cb(new Error('Only PDF, JPG, and PNG files are allowed!'));
    }
};

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB Limit
    fileFilter: fileFilter
});

// Routes
router.get('/types', getDocumentTypes);
router.get('/status', getStudentDocStatus);
router.post('/upload', upload.single('file'), uploadDocument);

module.exports = router;
