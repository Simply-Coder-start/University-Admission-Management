const Notification = require('../models/Notification');

// Helper to create and emit (internal use)
async function createNotification(data) {
    try {
        const notif = new Notification(data);
        await notif.save();

        // Emit real-time event if Socket.io is available
        if (global.io) {
            if (data.recipient_role === 'admin' || data.recipient_role === 'all') {
                global.io.emit('new_notification', notif);
            }
            // Add specific rooms later if needed
        }
        return notif;
    } catch (err) {
        console.error("Notification Create Error:", err);
    }
}

// @desc    Get All Notifications
// @route   GET /api/notifications
const getNotifications = async (req, res) => {
    try {
        const { role = 'admin', limit = 20, studentId } = req.query; // Added studentId query param

        let query = {};

        if (role === 'student' && studentId) {
            // Student: Get their specific msgs OR broadcast 'all' msgs
            query = {
                $or: [
                    { recipient_role: 'student', student_id: studentId },
                    { recipient_role: 'all' }
                ]
            };
        } else {
            // Admin: Get admin msgs OR broadcast 'all' msgs
            query = {
                $or: [
                    { recipient_role: 'admin' },
                    { recipient_role: 'all' }
                ]
            };
        }

        const notifications = await Notification.find(query)
            .sort({ created_at: -1 })
            .limit(parseInt(limit));

        const unreadCount = await Notification.countDocuments({ ...query, is_read: false });

        res.json({ success: true, data: notifications, unread: unreadCount });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to fetch notifications' });
    }
};

// @desc    Mark Notification as Read
// @route   PATCH /api/notifications/:id/read
const markRead = async (req, res) => {
    try {
        await Notification.findByIdAndUpdate(req.params.id, { is_read: true });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update' });
    }
};

// @desc    Mark ALL as Read
// @route   PATCH /api/notifications/read-all
const markAllRead = async (req, res) => {
    try {
        await Notification.updateMany({ is_read: false }, { is_read: true });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update' });
    }
};

module.exports = {
    createNotification,
    getNotifications,
    markRead,
    markAllRead
};
