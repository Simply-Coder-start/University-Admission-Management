const mongoose = require('mongoose');

// Build URI from either MONGO_URI or parts
function buildMongoUri() {
  if (process.env.MONGO_URI && process.env.MONGO_URI.trim()) {
    return process.env.MONGO_URI.trim();
  }
  const user = encodeURIComponent(process.env.MONGO_USER || '');
  const pass = encodeURIComponent(process.env.MONGO_PASSWORD || '');
  const host = process.env.MONGO_HOST || '';
  const db = process.env.MONGO_DB || 'pacific_uni';
  if (!user || !pass || !host) {
    throw new Error('Missing MongoDB connection details. Set MONGO_URI or MONGO_USER, MONGO_PASSWORD, MONGO_HOST, and MONGO_DB in .env');
  }
  return `mongodb+srv://${user}:${pass}@${host}/${db}?retryWrites=true&w=majority`;
}

async function connectMongo() {
  const uri = buildMongoUri();
  const options = {
    serverSelectionTimeoutMS: 15000,
    maxPoolSize: 10,
    family: 4, // Force IPv4 to avoid some DNS issues
  };
  await mongoose.connect(uri, options);
  return mongoose.connection;
}

module.exports = { connectMongo };
