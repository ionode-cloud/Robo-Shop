require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const connectDB = require('./config/db');

const path = require('path');

// ── Connect to MongoDB ──
connectDB();

const app = express();

// Serve uploaded files statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ── Middleware ──
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:3000',
  'https://robo-shop.ionode.cloud',
  'https://robo-shop-admin.ionode.cloud'
];

if (process.env.FRONTEND_URL) {
  allowedOrigins.push(process.env.FRONTEND_URL.replace(/\/$/, ''));
}
if (process.env.ADMIN_URL) {
  allowedOrigins.push(process.env.ADMIN_URL.replace(/\/$/, ''));
}

app.use(cors({
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);
    
    // Normalize by stripping protocol and trailing slash
    const normalizedOrigin = origin.replace(/^https?:\/\//, '').replace(/\/$/, '');
    
    // Also normalize allowedOrigins list for comparison
    const normalizedAllowed = allowedOrigins.map(url => url.replace(/^https?:\/\//, '').replace(/\/$/, ''));
    
    if (
      normalizedAllowed.includes(normalizedOrigin) ||
      normalizedOrigin.endsWith('.ionode.cloud') ||
      normalizedOrigin === 'ionode.cloud'
    ) {
      callback(null, true);
    } else {
      console.warn(`CORS blocked request from origin: ${origin}`);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
if (process.env.NODE_ENV === 'development') app.use(morgan('dev'));

// ── Routes ──
app.use('/api/auth',       require('./routes/authRoutes'));
app.use('/api/products',   require('./routes/productRoutes'));
app.use('/api/orders',     require('./routes/orderRoutes'));
app.use('/api/admin/content', require('./routes/siteContentRoutes'));
app.use('/api/content',       require('./routes/siteContentRoutes'));
app.use('/api/admin',      require('./routes/adminRoutes'));
app.use('/api/categories', require('./routes/categoryRoutes'));
app.use('/api/badges',     require('./routes/badgeRoutes'));
app.use('/api/upload',     require('./routes/uploadRoutes'));
app.use('/api/delivery-fees', require('./routes/deliveryFeeRoutes'));
app.use('/api/coupons', require('./routes/couponRoutes'));
app.use('/api/contact', require('./routes/contactRoutes'));

// ── Health Check ──
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: '🤖 Robo-Shop API is running', env: process.env.NODE_ENV });
});

// ── 404 Handler ──
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
});

// ── Global Error Handler ──
app.use((err, req, res, next) => {
  console.error('🔥 Error:', err.stack);
  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

// ── Start Server ──
const PORT = process.env.PORT;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT} in ${process.env.NODE_ENV} mode`);
});
