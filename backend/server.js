const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const connectDB = require('./config/db');

const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

// ── Connect to MongoDB ──
connectDB().then(() => {
  const seedData = require('./config/seed');
  seedData();
});

const app = express();

// ── Security Headers & Middleware ──
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  contentSecurityPolicy: false,
}));

// Rate limiter for authentication routes (prevents brute-force credential attacks)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes window
  max: 20, // max 20 login/register requests per IP per 15 mins
  message: { success: false, message: 'Too many authentication attempts from this IP. Please try again after 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/admin/login', authLimiter);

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
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD']
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Set COOP header to allow popup window communication without console warnings
app.use((req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
});

if (process.env.NODE_ENV === 'development') app.use(morgan('dev'));

// ── Routes ──
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/products', require('./routes/productRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/admin/content', require('./routes/siteContentRoutes'));
app.use('/api/content', require('./routes/siteContentRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/categories', require('./routes/categoryRoutes'));
app.use('/api/badges', require('./routes/badgeRoutes'));
app.use('/api/upload', require('./routes/uploadRoutes'));
app.use('/api/delivery-fees', require('./routes/deliveryFeeRoutes'));
app.use('/api/coupons', require('./routes/couponRoutes'));
app.use('/api/contact', require('./routes/contactRoutes'));
app.use('/api/delivery-zones', require('./routes/deliveryZoneRoutes'));
app.use('/api/delivery-settings', require('./routes/deliverySettingsRoutes'));
app.use('/api/couriers', require('./routes/courierRoutes'));
app.use('/api/payment', require('./routes/paymentRoutes'));

const cluster = require('cluster');

// ── Health Check ──
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: '🤖 Robo-Shop API is running',
    env: process.env.NODE_ENV,
    loadBalancing: {
      isClusterWorker: cluster.isWorker,
      workerPid: process.pid,
      masterPid: cluster.isWorker ? process.ppid : process.pid,
      mode: cluster.isWorker ? 'Multi-Core Cluster Load Balanced' : 'Single Instance'
    }
  });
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
const http = require('http');
const { initSocket } = require('./config/socket');

const envConfig = require('dotenv').config({ path: path.join(__dirname, '.env') }).parsed || {};
const PORT = envConfig.PORT || process.env.PORT || 5226;

const server = http.createServer(app);
initSocket(server, allowedOrigins);

server.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT} in ${process.env.NODE_ENV} mode`);
});
