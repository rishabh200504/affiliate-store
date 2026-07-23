const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 5000, // 5-second timeout
    });
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`⚠️  MongoDB not reachable: ${error.message}`);
    console.warn('   Server will still run — start MongoDB to enable product features.');
    // Do NOT exit. The HTTP server continues to serve the frontend.
  }
};

module.exports = connectDB;
