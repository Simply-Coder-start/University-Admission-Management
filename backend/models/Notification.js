const mongoose = require('mongoose');

const NotificationSchema = new mongoose.Schema({
    recipient_role: {
        type: String,
        enum: ['admin', 'student', 'all'],
        default: 'admin'
    },
    student_id: { type: String }, // Optional, for specific student
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: {
        type: String,
        enum: ['info', 'success', 'warning', 'error'],
        default: 'info'
    },
    is_read: { type: Boolean, default: false },
    link: { type: String }, // Action link
    created_at: { type: Date, default: Date.now }
}, {
    collection: 'notifications'
});

NotificationSchema.index({ created_at: -1 });

module.exports = mongoose.model('Notification', NotificationSchema);
