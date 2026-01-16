const pool = require('../config/db');
const fs = require('fs');
const path = require('path');

// Helper: Ensure storage dir exists
const storageDir = path.join(__dirname, '../storage/uploads');
if (!fs.existsSync(storageDir)) {
    fs.mkdirSync(storageDir, { recursive: true });
}

// @desc    Get All Configured Document Types
// @route   GET /api/student/documents/types
const getDocumentTypes = async (req, res) => {
    try {
        const { rows } = await pool.query("SELECT * FROM document_types ORDER BY is_required DESC, id ASC");
        res.json(rows);
    } catch (err) {
        console.warn("DB Fail: Returning Zero State");
        res.json([]);
    }
};

// @desc    Get Student's Current Upload Status
// @route   GET /api/student/documents/status
const getStudentDocStatus = async (req, res) => {
    const { appId } = req.query;

    if (!appId) return res.status(400).json({ error: "Applicant ID required" });

    try {
        const { rows } = await pool.query(`
            SELECT 
                d.id as doc_id,
                d.document_type_id,
                dt.name as type_name,
                d.status,
                d.file_name,
                d.uploaded_at,
                d.rejection_reason,
                dt.is_required
            FROM document_types dt
            LEFT JOIN student_documents d ON dt.id = d.document_type_id AND d.application_id = $1
            ORDER BY dt.is_required DESC
        `, [appId]);

        res.json(rows);
    } catch (err) {
        console.warn("DB Fail: Serving Zero State");
        res.json([]);
    }
};

// @desc    Upload a Document
// @route   POST /api/student/documents/upload
const uploadDocument = async (req, res) => {
    const { appId, typeId } = req.body;
    const file = req.file;

    if (!file) return res.status(400).json({ error: "No file uploaded" });

    const client = await pool.connect().catch(e => null);
    if (!client) {
        // Return error in Zero State enforcement if DB is down.
        // No manual uploads without DB.
        return res.status(503).json({ error: "Service Unavailable (DB Offline)" });
    }

    try {
        await client.query('BEGIN');

        const query = `
            INSERT INTO student_documents (application_id, document_type_id, file_path, file_name, mime_type, file_size, status, uploaded_at)
            VALUES ($1, $2, $3, $4, $5, $6, 'PENDING', NOW())
            ON CONFLICT (application_id, document_type_id) 
            DO UPDATE SET 
                file_path = EXCLUDED.file_path,
                file_name = EXCLUDED.file_name,
                mime_type = EXCLUDED.mime_type,
                file_size = EXCLUDED.file_size,
                status = 'PENDING',
                rejection_reason = NULL,
                uploaded_at = NOW();
        `;
        await client.query(query, [appId, typeId, file.path, file.originalname, file.mimetype, file.size]);
        await client.query('COMMIT');
        res.json({ success: true, message: "File Uploaded Successfully" });

    } catch (err) {
        await client.query('ROLLBACK');
        console.error(err);
        if (file.path && fs.existsSync(file.path)) fs.unlinkSync(file.path);
        res.status(500).json({ error: err.message });
    } finally {
        if (client) client.release();
    }
};

module.exports = { getDocumentTypes, getStudentDocStatus, uploadDocument };
