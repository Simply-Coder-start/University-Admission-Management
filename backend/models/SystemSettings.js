const mongoose = require('mongoose');

const SystemSettingsSchema = new mongoose.Schema({
  id: { type: Number, default: 1, unique: true, index: true },
  application_start_date: { type: Date, default: Date.now },
  application_end_date: { type: Date, default: () => new Date(Date.now() + 30*24*60*60*1000) },
  merit_publish_date: { type: Date, default: () => new Date(Date.now() + 40*24*60*60*1000) },
  allocation_start_date: { type: Date, default: () => new Date(Date.now() + 45*24*60*60*1000) },
  enable_email_notifications: { type: Boolean, default: true },
  auto_seat_allocation: { type: Boolean, default: false },
  auto_doc_verification: { type: Boolean, default: false },
  updated_at: { type: Date, default: Date.now }
}, { collection: 'system_settings' });

SystemSettingsSchema.pre('save', function(next) {
  this.updated_at = new Date();
  next();
});

module.exports = mongoose.model('SystemSettings', SystemSettingsSchema);
