const mongoose = require('mongoose');

const SeatAllocationSchema = new mongoose.Schema({
  application_id: { type: String, required: true, unique: true, index: true },
  department: { type: String, required: true, index: true },
  allocation_status: { 
    type: String, 
    enum: ['ALLOCATED', 'WAITLISTED', 'REJECTED'],
    default: 'ALLOCATED',
    index: true
  },
  allocation_rank: Number,
  created_at: { type: Date, default: Date.now, index: true },
  updated_at: { type: Date, default: Date.now }
}, { 
  collection: 'seat_allocations',
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

SeatAllocationSchema.index({ department: 1, allocation_status: 1 });

module.exports = mongoose.model('SeatAllocation', SeatAllocationSchema);
