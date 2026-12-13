const mongoose = require('mongoose');

mongoose.set('sanitizeFilter', true);
mongoose.set('strictQuery', true);

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      maxPoolSize: 100, // High concurrency database pool (up to 100 parallel connections)
      minPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error('❌ MongoDB Connection Error: Unable to connect to configured database.');
    if (process.env.NODE_ENV !== 'production') {
      console.error(`   Reason: ${error.message}`);
    }
    process.exit(1);
  }
};

module.exports = connectDB;
