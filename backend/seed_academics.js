const mongoose = require('mongoose');
require('dotenv').config();
const { connectMongo } = require('./config/mongo');
const AcademicRecord = require('./models/AcademicRecord');

async function seed() {
    try {
        await connectMongo();
        console.log("Connected to Mongo");

        const targetId = '77094675-4748-4d9b-ab37-5cd134aa9b8f';

        // Check if exists
        const exists = await AcademicRecord.findOne({ application_id: targetId });
        if (exists) {
            console.log("Academic Record already exists for " + targetId);
            process.exit(0);
        }

        const newRecord = new AcademicRecord({
            application_id: targetId,
            roll_number: "CS-2024-88",
            program: "B.Tech Computer Science",
            cgpa: 3.82,
            semesters: [
                {
                    semester_number: 1,
                    sgpa: 3.2,
                    is_current: false,
                    subjects: [
                        { code: "CS101", name: "Intro to Programming", credits: 4, attendance_percentage: 95, marks_obtained: 88, grade: "A", faculty_name: "Dr. Smith", status: "Eligible" },
                        { code: "MA101", name: "Calculus I", credits: 4, attendance_percentage: 80, marks_obtained: 75, grade: "B+", faculty_name: "Prof. Nash", status: "Eligible" }
                    ]
                },
                {
                    semester_number: 2,
                    sgpa: 3.4,
                    is_current: false,
                    subjects: []
                },
                {
                    semester_number: 3,
                    sgpa: 3.5,
                    is_current: false,
                    subjects: []
                },
                {
                    semester_number: 4,
                    sgpa: 3.55,
                    is_current: false,
                    subjects: []
                },
                {
                    semester_number: 5,
                    sgpa: 3.7,
                    is_current: false,
                    subjects: []
                },
                {
                    semester_number: 6,
                    sgpa: 3.8,
                    is_current: true,
                    subjects: [
                        {
                            code: "CS601",
                            name: "Advanced Algorithms",
                            credits: 4,
                            attendance_percentage: 92,
                            marks_obtained: null,
                            grade: null,
                            faculty_name: "Dr. Smith",
                            status: "Eligible"
                        },
                        {
                            code: "CS602",
                            name: "Data Structures II",
                            credits: 3,
                            attendance_percentage: 88,
                            marks_obtained: null,
                            grade: null,
                            faculty_name: "Prof. Jane",
                            status: "Eligible"
                        },
                        {
                            code: "CS605",
                            name: "Database Systems",
                            credits: 4,
                            attendance_percentage: 72,
                            marks_obtained: null,
                            grade: null,
                            faculty_name: "Dr. Alan",
                            status: "Warning"
                        }
                    ]
                }
            ]
        });

        await newRecord.save();
        console.log("Seeded Academic Record for " + targetId);

        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

seed();
