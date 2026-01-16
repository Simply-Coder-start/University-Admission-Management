const { connectMongo } = require('../config/mongo');
const SystemSettings = require('../models/SystemSettings');
const SystemAuditLog = require('../models/SystemAuditLog');

async function ensureSeed() {
  await connectMongo();
  const existing = await SystemSettings.findOne({ id: 1 });
  if (!existing) {
    await SystemSettings.create({ id: 1 });
  }
}

async function getSystemSettings() {
  await ensureSeed();
  const doc = await SystemSettings.findOne({ id: 1 }).lean();
  return doc;
}

async function updateSettings(updates, actorId, ip) {
  await ensureSeed();
  const oldDoc = await SystemSettings.findOne({ id: 1 }).lean();
  await SystemSettings.updateOne({ id: 1 }, { $set: { ...updates, updated_at: new Date() } });
  const newDoc = await SystemSettings.findOne({ id: 1 }).lean();
  await SystemAuditLog.create({
    actor_id: actorId || 1,
    action_type: 'UPDATE_SETTINGS',
    target_entity: 'System',
    old_value: oldDoc,
    new_value: newDoc,
    ip_address: ip
  });
  return newDoc;
}

async function updateTimeline({ start, end, merit, allocation }, actorId, ip) {
  await ensureSeed();
  const oldDoc = await SystemSettings.findOne({ id: 1 }).lean();
  await SystemSettings.updateOne({ id: 1 }, {
    $set: {
      application_start_date: new Date(start),
      application_end_date: new Date(end),
      merit_publish_date: new Date(merit),
      allocation_start_date: new Date(allocation),
      updated_at: new Date()
    }
  });
  const newDoc = await SystemSettings.findOne({ id: 1 }).lean();
  await SystemAuditLog.create({
    actor_id: actorId || 1,
    action_type: 'UPDATE_TIMELINE',
    target_entity: 'System',
    old_value: oldDoc,
    new_value: newDoc,
    ip_address: ip
  });
  return newDoc;
}

const DepartmentSeats = require('../models/DepartmentSeats');
const SeatAllocation = require('../models/SeatAllocation');

module.exports = { getSystemSettings, updateSettings, updateTimeline, updateSeats };

async function updateSeats(updates, actorId, ip) {
  await ensureSeed();
  const results = [];

  for (const item of updates) {
    const { dept_id, new_capacity } = item;

    // Find department name for checking allocations
    const dept = await DepartmentSeats.findOne({ id: dept_id });
    if (!dept) {
      throw new Error(`Department with ID ${dept_id} not found`);
    }

    // Check Constraints
    const allocatedCount = await SeatAllocation.countDocuments({
      department: dept.name,
      allocation_status: 'ALLOCATED'
    });

    if (new_capacity < allocatedCount) {
      throw new Error(`Conflict: Cannot reduce capacity to ${new_capacity}. Department ${dept.name} has ${allocatedCount} allocated seats.`);
    }

    // Update
    const oldSeat = { ...dept.toObject() };
    dept.total_seats = new_capacity;
    dept.updated_at = new Date();
    await dept.save();

    results.push(dept);

    // Audit
    await SystemAuditLog.create({
      actor_id: actorId || 1,
      action_type: 'UPDATE_SEATS',
      target_entity: `Dept ${dept.name}`,
      old_value: { capacity: oldSeat.total_seats },
      new_value: { capacity: new_capacity },
      ip_address: ip
    });
  }
  return results;
}
