const mongoose = require('mongoose');

const SystemAuditLogSchema = new mongoose.Schema({
  actor_id: Number,
  action_type: String,
  target_entity: String,
  old_value: mongoose.Schema.Types.Mixed,
  new_value: mongoose.Schema.Types.Mixed,
  ip_address: String,
  timestamp: { type: Date, default: Date.now }
}, { collection: 'system_audit_logs' });

module.exports = mongoose.model('SystemAuditLog', SystemAuditLogSchema);
