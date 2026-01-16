const AcademicRecord = require('../models/AcademicRecord');

// Get Academic Record for a Student
exports.getAcademicRecord = async (req, res) => {
    try {
        const { applicationId } = req.params;

        let record = await AcademicRecord.findOne({ application_id: applicationId });

        if (!record) {
            // OPTIONAL: For dev, return mock/empty structure or 404
            // returning 404 is correct, but let's be helpful and return a clean structure
            return res.status(404).json({ message: "Academic record not found" });
        }

        res.json(record);
    } catch (error) {
        console.error("Error fetching academic record:", error);
        res.status(500).json({ message: "Server error fetching academics" });
    }
};

// Generate/Export Report Card (Data Payload)
exports.getReportCardData = async (req, res) => {
    try {
        const { applicationId } = req.params;
        const record = await AcademicRecord.findOne({ application_id: applicationId });

        if (!record) {
            return res.status(404).json({ message: "Record not found" });
        }

        // Format for Report Card
        const report = {
            studentId: record.application_id,
            rollNo: record.roll_number,
            program: record.program,
            cgpa: record.cgpa,
            semesters: record.semesters.map(s => ({
                semester: s.semester_number,
                sgpa: s.sgpa,
                subjects: s.subjects.map(sub => ({
                    code: sub.code,
                    name: sub.name,
                    grade: sub.grade,
                    credits: sub.credits
                }))
            })),
            generatedDate: new Date()
        };

        res.json(report);
    } catch (error) {
        console.error("Error generating report card:", error);
        res.status(500).json({ message: "Server error" });
    }
};
