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
    try {
      const Payment = require('../models/Payment');
      const Order = require('../models/Order');
      await Payment.migrateIndexes();
      await Order.migrateIndexes();
    } catch (migrationErr) {
      console.error('⚠️ Payment index migration warning:', migrationErr.message);
    }
    try {
      const { syncAllBillsFromDatabase } = require('../utils/billStore');
      await syncAllBillsFromDatabase();
    } catch (billSyncErr) {
      console.warn('⚠️ Initial bill.json sync warning:', billSyncErr.message);
    }
  } catch (error) {
    console.error('❌ MongoDB Connection Error: Unable to connect to configured database.');
    if (process.env.NODE_ENV !== 'production') {
      console.error(`   Reason: ${error.message}`);
    }
    process.exit(1);
  }
};

module.exports = connectDB;
