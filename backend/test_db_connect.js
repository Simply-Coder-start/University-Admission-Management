const mongoose = require('mongoose');
const uri = "mongodb+srv://nametomer062_db_user:vS3YVbwW01YD0Pky@cluster0.ea0b7mv.mongodb.net/pacific_uni?retryWrites=true&w=majority&appName=Cluster0";

console.log("Attempting to connect to MongoDB...");

mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000
})
    .then(() => {
        console.log("✅ CONNECTION SUCCESSFUL!");
        process.exit(0);
    })
    .catch(err => {
        console.error("❌ CONNECTION FAILED:");
        console.error(err.message);
        if (err.reason) console.error("Reason:", err.reason);
        process.exit(1);
    });
