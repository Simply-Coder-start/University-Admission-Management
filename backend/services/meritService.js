const { connectMongo } = require('../config/mongo');
const Application = require('../models/Application');
const MeritList = require('../models/MeritList');
const EntranceExam = require('../models/EntranceExam');

async function ensureConnected() {
  await connectMongo();
}

async function generateMeritList() {
  await ensureConnected();

  // Delete old merit list
  await MeritList.deleteMany({});

  // Get all submitted applications with valid scores, INCLUDING VERIFIED/ALLOCATED
  const applications = await Application.find({
    application_status: { $in: ['SUBMITTED', 'UNDER_REVIEW', 'VERIFIED', 'ALLOCATED'] }
  }).lean();

  if (applications.length === 0) {
    return { created: 0, errors: 0 };
  }

  // Fetch Entrance Scores (Source of Truth)
  const appIds = applications.map(a => a.application_id);
  const entranceExams = await EntranceExam.find({ application_id: { $in: appIds } }).lean();
  const scoreMap = {};
  entranceExams.forEach(ex => {
    // Use latest score if multiple? (should be unique per app_id)
    if (ex.status !== 'Absent') {
      scoreMap[ex.application_id] = ex.score;
    }
  });

  let rank = 1;
  const meritRecords = [];

  for (const app of applications) {
    // 1. Calculate weighted components
    // Priority: EntranceExam > Application > 0
    let entranceScore = scoreMap[app.application_id];

    // If not in EntranceExam, check Application
    if (entranceScore === undefined || entranceScore === null) {
      entranceScore = app.evaluation_score;
    }

    // For calculation: treat null as 0
    const calcEntranceScore = (entranceScore === null || entranceScore === undefined) ? 0 : Number(entranceScore);
    const marks12th = Number(app.marks_12th) || 0;

    // 2. Age Bonus Calculation
    let ageBonus = 0;
    let age = 0;
    if (app.dob) {
      const dobDate = new Date(app.dob);
      const today = new Date();
      age = today.getFullYear() - dobDate.getFullYear();
      if (today.getMonth() < dobDate.getMonth() || (today.getMonth() === dobDate.getMonth() && today.getDate() < dobDate.getDate())) {
        age--;
      }

      if (age <= 18) ageBonus = 5;
      else if (age === 19) ageBonus = 3;
      else if (age >= 20) ageBonus = 1;
    }

    // 3. Final Score
    // 3. Final Score
    const weightedScore = (calcEntranceScore * 0.6) + (marks12th * 0.3) + ageBonus;
    // Round to 2 decimal places
    let finalScore = Math.round(weightedScore * 100) / 100;

    // Safety check for NaN (e.g. if partial data)
    if (isNaN(finalScore)) {
      finalScore = 0;
    }

    const meritEntry = {
      application_id: app.application_id,
      // rank will be assigned after sorting
      total_score: finalScore,
      marks_10th: app.marks_10th || 0,
      marks_12th: marks12th,
      evaluation_score: entranceScore,
      eligibility_status: 'ELIGIBLE',
      age_bonus: ageBonus
    };
    // Temporarily attach DOB for sorting (won't be saved if not in schema)
    meritEntry.dob = app.dob ? new Date(app.dob) : new Date(0);

    meritRecords.push(meritEntry);
  }

  // Sort by weighted criteria
  meritRecords.sort((a, b) => {
    // 1. Total Score (Highest First)
    if (b.total_score !== a.total_score) {
      return b.total_score - a.total_score;
    }
    // 2. Entrance Score (Highest First)
    if (b.evaluation_score !== a.evaluation_score) {
      return b.evaluation_score - a.evaluation_score;
    }
    // 3. 12th Marks (Highest First)
    if (b.marks_12th !== a.marks_12th) {
      return b.marks_12th - a.marks_12th;
    }
    // 4. Age (Younger First)
    // Younger means LARGER date (born later)
    // So Sort DESCENDING by DOB
    return b.dob - a.dob;
  });

  // Assign Ranks
  meritRecords.forEach((record, index) => {
    record.rank = index + 1;
  });

  // Insert all merit records
  const result = await MeritList.insertMany(meritRecords, { ordered: false }).catch(err => {
    // Continue on partial success
    return { insertedCount: meritRecords.length, errors: err.writeErrors?.length || 0 };
  });

  return {
    created: result.insertedCount || meritRecords.length,
    errors: result.errors || 0
  };
}

async function getMeritList(sortBy = 'rank', limit = null) {
  await ensureConnected();

  let query = MeritList.find({}).sort({ [sortBy]: 1 });

  if (limit) {
    query = query.limit(limit);
  }

  return query.lean();
}

async function getMeritListByRank(rankStart, rankEnd) {
  await ensureConnected();
  return MeritList.find({
    rank: { $gte: rankStart, $lte: rankEnd }
  }).sort({ rank: 1 }).lean();
}

async function getMeritByApplicationId(application_id) {
  await ensureConnected();
  return MeritList.findOne({ application_id }).lean();
}

async function updateMeritEligibility(application_id, status) {
  await ensureConnected();
  return MeritList.findOneAndUpdate(
    { application_id },
    { eligibility_status: status },
    { new: true }
  ).lean();
}

async function countMeritList() {
  await ensureConnected();
  return MeritList.countDocuments({});
}

module.exports = {
  generateMeritList,
  getMeritList,
  getMeritListByRank,
  getMeritByApplicationId,
  updateMeritEligibility,
  countMeritList
};
