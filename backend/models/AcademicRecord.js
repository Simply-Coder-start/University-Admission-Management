const mongoose = require('mongoose');

const subjectSchema = new mongoose.Schema({
    code: { type: String, required: true },
    name: { type: String, required: true },
    credits: { type: Number, required: true },
    attendance_percentage: { type: Number, required: true },
    marks_obtained: { type: Number }, // Out of 100 usually
    total_marks: { type: Number, default: 100 },
    grade: { type: String }, // A, B, etc.
    faculty_name: { type: String },
    faculty_avatar: { type: String }, // URL
    status: { type: String, enum: ['Eligible', 'Warning', 'Debarred'], default: 'Eligible' }
});

const semesterSchema = new mongoose.Schema({
    semester_number: { type: Number, required: true },
    sgpa: { type: Number, default: 0.0 }, // Semester GPA
    subjects: [subjectSchema],
    is_current: { type: Boolean, default: false }
});

const academicRecordSchema = new mongoose.Schema({
    application_id: { type: String, required: true, unique: true }, // Links to the student
    roll_number: { type: String }, // e.g. CS-2024-88
    program: { type: String }, // e.g. B.Tech Computer Science
    cgpa: { type: Number, default: 0.0 }, // Cumulative GPA
    semesters: [semesterSchema],
    created_at: { type: Date, default: Date.now },
    updated_at: { type: Date, default: Date.now }
});

module.exports = mongoose.model('AcademicRecord', academicRecordSchema);
