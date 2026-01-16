require('dotenv').config();
const { connectMongo } = require('./config/mongo');

(async () => {
  try {
    console.log('🔌 Connecting to MongoDB...');
    const conn = await connectMongo();
    console.log('✅ MongoDB Connected:', conn.host);
    process.exit(0);
  } catch (err) {
    console.error('❌ MongoDB Connection Failed');
    console.error('Message:', err.message);
    console.error('Details:', err);
    process.exit(1);
  }
})();
