const mongoose = require('mongoose');

const DepartmentSeatsSchema = new mongoose.Schema({
  id: { type: Number, unique: true, index: true },
  name: { type: String, unique: true, required: true, index: true },
  total_seats: { type: Number, default: 60, required: true },
  occupied_count: { type: Number, default: 0 },
  updated_at: { type: Date, default: Date.now }
}, { 
  collection: 'department_seats',
  timestamps: { updatedAt: 'updated_at' }
});

module.exports = mongoose.model('DepartmentSeats', DepartmentSeatsSchema);
