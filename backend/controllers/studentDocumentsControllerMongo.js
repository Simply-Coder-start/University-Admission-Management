const { connectMongo } = require('../config/mongo');
const documentService = require('../services/documentService');
const applicationService = require('../services/applicationService');

async function ensureConnected() {
  await connectMongo();
}

// @desc    Get Document Types
// @route   GET /api/documents/types
const getDocumentTypes = async (req, res) => {
  try {
    res.json([
      { id: 1, name: 'Birth Certificate', required: true },
      { id: 2, name: 'High School Certificate', required: true },
      { id: 3, name: 'Board Exam Marksheet', required: true },
      { id: 4, name: '10th Grade Transcript', required: false },
      { id: 5, name: '12th Grade Transcript', required: false },
      { id: 6, name: 'Entrance Exam Score', required: true },
      { id: 7, name: 'Address Proof', required: false }
    ]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch document types' });
  }
};

// @desc    Upload Document
// @route   POST /api/documents/upload/:applicationId
const uploadDocument = async (req, res) => {
  try {
    await ensureConnected();
    const { applicationId } = req.params;

    // Check if file was uploaded by Multer
    let { document_type, file_name, file_path, mime_type, file_size } = req.body;

    if (req.file) {
      file_name = req.file.originalname;
      file_path = req.file.path.replace(/\\/g, "/"); // Normalize path
      mime_type = req.file.mimetype;
      file_size = req.file.size;
    }

    if (!document_type || !file_name || !file_path) {
      return res.status(400).json({ error: 'Missing required fields or file' });
    }

    const doc = await documentService.uploadDocument(applicationId, {
      document_type, // TypeName string
      file_name,
      file_path,
      mime_type,
      file_size
    });

    res.status(201).json({
      message: 'Document uploaded successfully',
      document: doc
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to upload document' });
  }
};

// @desc    Get Documents by Application ID
// @route   GET /api/documents/:applicationId
const getDocumentsByApplicationId = async (req, res) => {
  try {
    await ensureConnected();
    const { applicationId } = req.params;

    const docs = await documentService.getDocumentsByApplicationId(applicationId);

    // Map to requested format
    const formattedDocs = docs.map(d => ({
      id: d.document_id,
      document_type: d.document_type, // Keeping this for internal logic
      name: d.document_type, // Requested "name"
      file_name: d.file_name,
      uploaded: true,
      verified: d.status === 'VERIFIED',
      status: d.status, // Keeping detailed status
      url: d.file_path
    }));

    res.json({
      status: "success",
      documents: formattedDocs
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      status: "error",
      message: "Unable to load documents"
    });
  }
};

// @desc    Get Documents by Status
// @route   GET /api/documents/status/:status
const getDocumentsByStatus = async (req, res) => {
  try {
    await ensureConnected();
    const { status } = req.params;

    const docs = await documentService.getDocumentsByStatus(status);

    // Enrich with applicant details
    const enriched = await Promise.all(
      docs.map(async (doc) => {
        const app = await applicationService.getApplicationById(doc.application_id);
        return {
          ...doc,
          applicantName: app ? `${app.first_name} ${app.last_name}` : 'Unknown',
          email: app?.email
        };
      })
    );

    res.json(enriched);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch documents' });
  }
};

// @desc    Verify Document
// @route   PATCH /api/documents/:documentId/verify
const verifyDocument = async (req, res) => {
  try {
    await ensureConnected();
    const { documentId } = req.params;
    const { status, comments } = req.body;

    if (!status) {
      return res.status(400).json({ error: 'Status is required' });
    }

    const updated = await documentService.verifyDocument(documentId, status, comments);

    if (!updated) {
      return res.status(404).json({ error: 'Document not found' });
    }

    res.json({
      message: 'Document verified successfully',
      document: updated
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to verify document' });
  }
};

// @desc    Get Verification Dashboard
// @route   GET /api/documents/dashboard
const getVerificationDashboard = async (req, res) => {
  try {
    await ensureConnected();

    const stats = await documentService.getVerificationList();
    res.json(stats);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch verification dashboard' });
  }
};

// @desc    Approve Applicant Documents (Bulk)
// @route   POST /api/verification/approve
const approveApplicant = async (req, res) => {
  try {
    await ensureConnected();
    const { appId } = req.body;

    // Update Application Doc status
    await applicationService.updateDocStatus(appId, 'VERIFIED');

    // Optionally update individual docs if needed, but for now app-level is enough for the flow

    // Trigger Notification
    const { createNotification } = require('./notificationController');
    await createNotification({
      title: 'Documents Verified',
      message: `Documents verified for Applicant ID: ${appId}`,
      type: 'success',
      recipient_role: 'admin',
      link: '/documents.html'
    });

    res.json({ message: 'Applicant documents verified successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to approve applicant' });
  }
};

// @desc    Reject Applicant Documents
// @route   POST /api/verification/reject
const rejectApplicant = async (req, res) => {
  try {
    await ensureConnected();
    const { appId } = req.body;

    // Update Application Doc status
    await applicationService.updateDocStatus(appId, 'REJECTED');

    // Revoke Seat if allocated
    const SeatAllocation = require('../models/SeatAllocation');
    await SeatAllocation.findOneAndUpdate({ application_id: appId }, { allocation_status: 'REVOKED' });

    // Trigger Notification
    const { createNotification } = require('./notificationController');
    await createNotification({
      title: 'Application Rejected',
      message: `Applicant ${appId} rejected due to document issues.`,
      type: 'warning',
      recipient_role: 'admin',
      link: '/documents.html'
    });

    res.json({ message: 'Applicant rejected and seat revoked' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to reject applicant' });
  }
};

const nodemailer = require('nodemailer');

// ... existing requires ...

// @desc    Send Admission Offer Email
// @route   POST /api/communication/send-offer
const sendOfferEmail = async (req, res) => {
  try {
    await ensureConnected();
    const { appId } = req.body;

    const app = await applicationService.getApplicationById(appId);
    if (!app) return res.status(404).json({ error: 'Applicant not found' });

    // 1. Validation Logic
    // Check Document Status
    if (app.doc_status !== 'VERIFIED') {
      return res.status(400).json({ error: 'Applicant documents not verified' });
    }

    // Check Seat Allocation Status
    const SeatAllocation = require('../models/SeatAllocation');
    const allocation = await SeatAllocation.findOne({ application_id: appId });

    if (!allocation || allocation.allocation_status !== 'ALLOCATED') {
      return res.status(400).json({ error: 'Applicant does not have an allocated seat' });
    }

    // 2. Setup Transporter
    // Note: User must set EMAIL_USER and EMAIL_PASS in .env
    // Ensure we strip whitespace which often causes 535 errors
    const emailUser = process.env.EMAIL_USER ? process.env.EMAIL_USER.trim() : '';
    const emailPass = process.env.EMAIL_PASS ? process.env.EMAIL_PASS.trim() : '';

    if (!emailUser || !emailPass) {
      throw new Error('Server email configuration missing');
    }

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: emailUser,
        pass: emailPass
      }
    });

    // 3. Send Email
    // Using verification of transporter to ensure config is correct before attempting send is good practice,
    // but for simplicity we will try-catch the send operation.

    const mailOptions = {
      from: `"Pacific Institute" <${process.env.EMAIL_USER}>`,
      to: app.email,
      subject: "🎉 Admission Offer - Pacific Institute of Technology",
      html: `
            <div style="font-family: Arial, sans-serif; color: #333;">
                <h2>Congratulations ${app.first_name}!</h2>
                <p>We are pleased to inform you that you have been offered admission to the <b>${app.department}</b> department at Pacific Institute of Technology.</p>
                
                <div style="background: #f0f9ff; padding: 15px; border-left: 4px solid #002147; margin: 20px 0;">
                    <p style="margin:0;"><strong>Application ID:</strong> ${app.application_id}</p>
                    <p style="margin:5px 0 0;"><strong>Department:</strong> ${app.department}</p>
                </div>

                <p>Please login to the portal to confirm your admission and pay the requisite fees.</p>
                <br/>
                <p>Regards,</p>
                <p><strong>Pacific Admissions Office</strong></p>
            </div>
        `
    };

    await transporter.sendMail(mailOptions);

    // 4. Update Database
    const Application = require('../models/Application');
    await Application.findOneAndUpdate(
      { application_id: appId },
      { email_status: 'SENT' }
    );

    // Trigger Notification
    const { createNotification } = require('./notificationController');
    await createNotification({
      title: 'Admission Offer Sent',
      message: `Offer letter sent to ${app.email}`,
      type: 'success',
      recipient_role: 'admin'
    });

    res.json({ message: `Offer sent to ${app.email}` });

  } catch (err) {
    console.error("Email Send Error:", err);

    // Update status to FAILED if possible
    try {
      const Application = require('../models/Application');
      await Application.findOneAndUpdate({ application_id: req.body.appId }, { email_status: 'FAILED' });
    } catch (e) { }

    res.status(500).json({ error: 'Failed to send offer email: ' + err.message });
  }
};

module.exports = {
  getDocumentTypes,
  uploadDocument,
  getDocumentsByApplicationId,
  getDocumentsByStatus,
  verifyDocument,
  getVerificationDashboard,
  getVerificationList: documentService.getVerificationList, // Ensure this is exported
  approveApplicant,
  rejectApplicant,
  sendOfferEmail
};
