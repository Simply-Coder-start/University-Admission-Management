const path = require('path');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const dotenv = require('dotenv');

// Load Config
dotenv.config();

// Optional: connect to MongoDB if selected
if ((process.env.DB_DRIVER || 'postgres') === 'mongo') {
    const { connectMongo } = require('./config/mongo');
    connectMongo()
        .then(() => console.log('✅ MongoDB connected at server start'))
        .catch((err) => console.error('⚠️ MongoDB connect error:', err.message));
}

// Prevent Crash on DB Errors
process.on('uncaughtException', (err) => {
    console.error('UNCAUGHT EXCEPTION:', err);
    // Keep running
});
process.on('unhandledRejection', (reason, promise) => {
    console.error('UNHANDLED REJECTION:', reason);
    // Keep running
});

const app = express();
const server = http.createServer(app);

// Event-Driven: Socket.io Setup
const io = new Server(server, {
    cors: {
        origin: "*", // Allow all for dev
        methods: ["GET", "POST", "PUT", "PATCH"]
    }
});

// Middleware
app.use(cors());
app.use(express.json());

// --- STATIC FILES SERVING ---
// Serve frontend files from parent directory
app.use(express.static(path.join(__dirname, '../frontend')));

// --- ROUTES ---
const useMongo = (process.env.DB_DRIVER || 'postgres') === 'mongo';

// Load SQL controllers only if not using Mongo
let submitFullApplication, generateMeritList, runAllocation;
if (!useMongo) {
    submitFullApplication = require('./controllers/admissionFlowController').submitFullApplication;
    generateMeritList = require('./controllers/meritListController').generateMeritList;
    runAllocation = require('./controllers/allocationController').runAllocation;
}

// Use Mongo-backed routes if DB_DRIVER=mongo, otherwise fall back to SQL routes
if (useMongo) {
    // Mongo-backed controllers for single-source-of-truth
    const dashboardControllerMongo = require('./controllers/dashboardControllerMongo');
    const applicantControllerMongo = require('./controllers/applicantControllerMongo');
    const meritListControllerMongo = require('./controllers/meritListControllerMongo');
    const allocationControllerMongo = require('./controllers/allocationControllerMongo');
    const studentDocumentsControllerMongo = require('./controllers/studentDocumentsControllerMongo');
    const entranceControllerMongo = require('./controllers/entranceControllerMongo');

    app.get('/api/dashboard/stats', dashboardControllerMongo.getDashboardStats);
    app.get('/api/dashboard/kpis', dashboardControllerMongo.getKPIs);
    app.get('/api/dashboard/activity', dashboardControllerMongo.getActivityLog);

    app.get('/api/v1/applicants', applicantControllerMongo.getAllApplicants);
    app.get('/api/v1/applicants/:id', applicantControllerMongo.getApplicantById);
    app.post('/api/v1/applicants', applicantControllerMongo.createApplicant);
    app.patch('/api/v1/applicants/:id/status', applicantControllerMongo.updateApplicantStatus);
    app.patch('/api/v1/applicants/:id/evaluation', applicantControllerMongo.updateEvaluationScore);

    app.post('/api/merit-list/generate', meritListControllerMongo.generateMeritList);
    app.get('/api/merit-list', meritListControllerMongo.getMeritList);
    app.get('/api/merit-list/export', meritListControllerMongo.exportMeritList); // EXPORT ROUTE
    app.get('/api/merit-list/:applicationId', meritListControllerMongo.getMeritByApplicationId);

    app.post('/api/allocation/run', allocationControllerMongo.runAllocation);
    app.get('/api/allocation', allocationControllerMongo.getAllAllocations);
    app.get('/api/allocation/:applicationId', allocationControllerMongo.getAllocationByApplicationId);

    // Multer Setup
    const multer = require('multer');
    const storage = multer.diskStorage({
        destination: function (req, file, cb) {
            const fs = require('fs');
            const dir = 'storage/uploads/';
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            cb(null, dir);
        },
        filename: function (req, file, cb) {
            cb(null, Date.now() + '-' + file.originalname);
        }
    });
    const upload = multer({ storage: storage });

    app.post('/api/documents/upload/:applicationId', upload.single('file'), studentDocumentsControllerMongo.uploadDocument);
    app.get('/api/documents/:applicationId', studentDocumentsControllerMongo.getDocumentsByApplicationId);
    app.get('/api/documents/types', studentDocumentsControllerMongo.getDocumentTypes);
    app.patch('/api/documents/:documentId/verify', studentDocumentsControllerMongo.verifyDocument);

    app.use('/api/auth', require('./routes/authMongo'));
    app.use('/api/admin', require('./routes/settingsRoutes'));

    // Mongo alias endpoints
    app.post('/api/applications/submit', applicantControllerMongo.createApplicant);
    app.post('/api/merit/generate', meritListControllerMongo.generateMeritList);
    app.post('/api/allocations/run', allocationControllerMongo.runAllocation);
    app.get('/api/admin/dashboard', dashboardControllerMongo.getDashboardStats);
    // ---- NEW ADMIN‑ALIAS ROUTES FOR VERIFICATION & ALLOCATION ----
    // Verification dashboard (used by admin UI)
    app.get('/api/verification/list', studentDocumentsControllerMongo.getVerificationDashboard);

    // Allocation admin endpoints (mirroring the SQL routes)
    // Explicit list/stats endpoints to match frontend calls
    app.get('/api/admin/allocations/list', allocationControllerMongo.getAllAllocations);
    app.get('/api/admin/allocations/stats', allocationControllerMongo.getDepartmentStats);
    app.get('/api/admin/allocations/count', allocationControllerMongo.getAllocationCount);
    app.get('/api/admin/allocations/department/:dept', allocationControllerMongo.getAllocationsByDepartment);
    app.get('/api/admin/allocations/status/:status', allocationControllerMongo.getAllocationsByStatus);

    app.get('/api/admin/allocations', allocationControllerMongo.getAllAllocations);
    app.get('/api/admin/allocations/:applicationId', allocationControllerMongo.getAllocationByApplicationId);

    // Manual Allocation (Global State Sync)
    app.post('/api/allocation/manual', allocationControllerMongo.manualAllocation);
    app.post('/api/seat-allocation/manual', allocationControllerMongo.manualAllocation); // Prompt Requirement
    app.post('/api/admin/allocations/manual', allocationControllerMongo.manualAllocation); // Frontend Alias matching API_BASE

    // Admin alias for applicant endpoints (used by frontend)
    app.get('/api/admin/applicants', applicantControllerMongo.getAllApplicants);
    app.get('/api/admin/applicants/:id', applicantControllerMongo.getApplicantById);
    app.post('/api/admin/applicants', applicantControllerMongo.createApplicant);
    app.patch('/api/admin/applicants/:id/status', applicantControllerMongo.updateApplicantStatus);
    app.patch('/api/admin/applicants/:id/evaluation', applicantControllerMongo.updateEvaluationScore);

    // Admin Verification Actions
    app.post('/api/verification/approve', studentDocumentsControllerMongo.approveApplicant);
    app.post('/api/verification/reject', studentDocumentsControllerMongo.rejectApplicant);

    // Communication
    app.post('/api/communication/send-offer', studentDocumentsControllerMongo.sendOfferEmail);

    // Entrance Exam
    app.get('/api/entrance/:applicationId', entranceControllerMongo.getEntranceDetails);
    app.patch('/api/entrance/:applicationId/score', entranceControllerMongo.updateEntranceScore);

    // Student Profile & Stats
    const studentProfileController = require('./controllers/studentProfileController');
    app.patch('/api/student/profile/:id', studentProfileController.updateStudentProfile);
    app.get('/api/student/stats/:id', studentProfileController.getStudentStats);

    // Academics
    const academicControllerMongo = require('./controllers/academicControllerMongo');
    app.get('/api/student/academics/:applicationId', academicControllerMongo.getAcademicRecord);
    app.get('/api/student/report-card/:applicationId', academicControllerMongo.getReportCardData);

    // Notifications
    const notificationController = require('./controllers/notificationController');
    app.get('/api/notifications', notificationController.getNotifications);
    app.patch('/api/notifications/:id/read', notificationController.markRead);
    app.patch('/api/notifications/read-all', notificationController.markAllRead);
} else {
    // SQL-backed routes (original)
    app.use('/api/auth', require('./routes/auth'));
    app.use('/api/dashboard', require('./routes/dashboard'));
    app.use('/api/student', require('./routes/student'));
    app.use('/api/v1/applicants', require('./routes/applicantRoutes'));
    app.use('/api/allocation', require('./routes/allocationRoutes'));
    app.use('/api/merit-list', require('./routes/meritListRoutes'));
    app.use('/api/admin', require('./routes/settingsRoutes'));
    app.use('/api/verification', require('./routes/verificationRoutes'));
    app.use('/api/communication', require('./routes/verificationRoutes'));
    app.use('/api/student/documents', require('./routes/studentDocsRoutes'));
    app.use('/api/flow', require('./routes/admissionFlowRoutes'));
    app.use('/api/admin/applicants', require('./routes/applicantRoutes'));

    // SQL alias endpoints
    app.post('/api/applications/submit', submitFullApplication);
    app.post('/api/merit/generate', generateMeritList);
    app.post('/api/allocations/run', runAllocation);
    app.get('/api/admin/dashboard', require('./controllers/dashboardController').getDashboardStats);
}

// --- REAL-TIME EVENT BUS ---
io.on('connection', (socket) => {
    console.log('🔌 Client Connected:', socket.id);

    // Join Rooms based on Role
    socket.on('join_room', (role) => {
        socket.join(role); // e.g., 'admin', 'student'
        console.log(`User ${socket.id} joined room: ${role}`);
    });

    socket.on('disconnect', () => {
        console.log('Client Disconnected', socket.id);
    });
});

// Global Event Emitter for Controllers
global.io = io;

// Simple Health Check
app.get('/', (req, res) => {
    res.send({ status: 'Online', system: 'Pacific University Backend v1.4' });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
