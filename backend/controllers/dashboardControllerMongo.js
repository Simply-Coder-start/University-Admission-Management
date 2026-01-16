const { connectMongo } = require('../config/mongo');
const dashboardService = require('../services/dashboardService');

// Ensure Mongo connection
async function ensureConnected() {
  await connectMongo();
}

// @desc    Get KPI Card Stats (MongoDB only)
// @route   GET /api/dashboard/kpis
const getKPIs = async (req, res) => {
  try {
    await ensureConnected();
    
    const stats = await dashboardService.getDashboardStats();
    const appsByDept = await dashboardService.getApplicantsByDepartment();
    
    res.json({
      applicants: {
        value: stats.totalApplicants,
        trend: "+5%",
        trendColor: "text-green-500"
      },
      allocation: {
        value: stats.allocatedCount,
        capacity: stats.totalCapacity,
        trend: `${stats.occupiedSeats}/${stats.totalCapacity}`,
        trendColor: "text-blue-500"
      },
      documents: {
        value: stats.pendingDocStatus,
        verified: stats.verifiedDocs,
        trend: "In Progress",
        trendColor: "text-orange-500"
      },
      meritGenerated: {
        value: stats.meritCount,
        trend: stats.meritCount > 0 ? "Generated" : "Pending",
        trendColor: stats.meritCount > 0 ? "text-green-500" : "text-red-500"
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch KPIs' });
  }
};

// @desc    Get Dashboard Stats
// @route   GET /api/dashboard/stats
const getDashboardStats = async (req, res) => {
  try {
    await ensureConnected();
    
    const stats = await dashboardService.getDashboardStats();
    const recentApplicants = await dashboardService.getRecentApplicants(10);
    const appsByDept = await dashboardService.getApplicantsByDepartment();
    const statusBreakdown = await dashboardService.getApplicationStatusBreakdown();
    const auditLog = await dashboardService.getAuditLog(20);
    
    res.json({
      summary: {
        totalApplicants: stats.totalApplicants,
        submittedApps: stats.submittedApps,
        allocatedApps: stats.allocatedApps,
        pendingDocs: stats.pendingDocStatus,
        totalCapacity: stats.totalCapacity,
        occupiedSeats: stats.occupiedSeats,
        availableSeats: stats.availableSeats
      },
      recentApplicants: recentApplicants.map(app => ({
        id: app.application_id,
        name: `${app.first_name} ${app.last_name}`,
        email: app.email,
        department: app.department,
        status: app.application_status,
        submittedAt: app.submitted_at
      })),
      departmentStats: appsByDept,
      statusBreakdown,
      auditLog
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch dashboard stats' });
  }
};

// @desc    Get Applications by Status
// @route   GET /api/dashboard/applicants/:status
const getApplicantsByStatus = async (req, res) => {
  try {
    await ensureConnected();
    const { status } = req.params;
    
    const applicationService = require('../services/applicationService');
    const applicants = await applicationService.getApplicationsByStatus(status);
    
    res.json(applicants.map(app => ({
      id: app.application_id,
      name: `${app.first_name} ${app.last_name}`,
      email: app.email,
      department: app.department,
      status: app.application_status,
      docStatus: app.doc_status,
      submittedAt: app.submitted_at
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch applicants' });
  }
};

// @desc    Get Applicants by Department
// @route   GET /api/dashboard/department/:dept
const getApplicantsByDept = async (req, res) => {
  try {
    await ensureConnected();
    const { dept } = req.params;
    
    const applicationService = require('../services/applicationService');
    const applicants = await applicationService.getApplicationsByDepartment(dept);
    
    res.json(applicants.map(app => ({
      id: app.application_id,
      name: `${app.first_name} ${app.last_name}`,
      email: app.email,
      status: app.application_status,
      docStatus: app.doc_status
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch department applicants' });
  }
};

// @desc    Get Activity Logs
// @route   GET /api/dashboard/activity
const getActivityLog = async (req, res) => {
  try {
    await ensureConnected();
    
    const auditLog = await dashboardService.getAuditLog(50);
    res.json(auditLog);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch activity log' });
  }
};

module.exports = {
  getKPIs,
  getDashboardStats,
  getApplicantsByStatus,
  getApplicantsByDept,
  getActivityLog
};
