const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const connectDB = require('./config/db');

const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const validateEnv = require('./config/validateEnv');
validateEnv();

// ── Connect to MongoDB ──
connectDB().then(() => {
  const seedData = require('./config/seed');
  seedData();
});

const app = express();
app.disable('x-powered-by');

// ── Security Headers & Middleware ──
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  hidePoweredBy: true,
  noSniff: true,
  frameguard: { action: 'deny' },
  hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  contentSecurityPolicy: false,
}));

// Multi-Tier Rate Limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes window
  max: 500, // max 500 requests per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests from this IP. Please try again after 15 minutes.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes window
  max: 20, // max 20 login/register requests per IP per 15 mins
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many authentication attempts from this IP. Please try again after 15 minutes.' },
});

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many contact messages submitted. Please try again later.' },
});

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'File upload rate limit reached. Please try again later.' },
});

// Apply rate limiters
app.use('/api/', apiLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/admin/login', authLimiter);
app.use('/api/contact', contactLimiter);
app.use('/api/upload', uploadLimiter);

// Serve uploaded files statically with security headers (nosniff and strict CSP)
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
  setHeaders: (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; media-src 'self'; img-src 'self'");
  }
}));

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

    const normalizedOrigin = origin.replace(/\/$/, '').toLowerCase();
    const normalizedAllowed = allowedOrigins.map(url => url.replace(/\/$/, '').toLowerCase());

    const isExplicitAllowed = normalizedAllowed.includes(normalizedOrigin);
    const isIonodeDomain = /^https?:\/\/([a-z0-9-]+\.)?ionode\.cloud$/.test(normalizedOrigin);

    if (isExplicitAllowed || isIonodeDomain) {
      callback(null, true);
    } else {
      console.warn(`CORS blocked request from origin: ${origin}`);
      callback(null, false);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));

// Input sanitization against NoSQL injection
const { sanitizeInput } = require('./middleware/sanitizeMiddleware');
app.use(sanitizeInput);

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

// ── Health Check (Sanitized) ──
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: '🤖 Robo-Shop API is running',
    status: 'healthy',
    timestamp: new Date().toISOString()
  });
});

// ── 404 Handler ──
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });
});

// ── Global Error Handler (Production Safe) ──
app.use((err, req, res, _next) => {
  if (process.env.NODE_ENV !== 'production') {
    console.error('🔥 Error:', err.stack);
  } else {
    console.error('🔥 Error:', err.message);
  }

  const statusCode = err.statusCode || (err.name === 'ValidationError' ? 400 : 500);
  const message = (process.env.NODE_ENV === 'production' && statusCode >= 500)
    ? 'An internal server error occurred. Please try again later.'
    : (err.message || 'Internal Server Error');

  res.status(statusCode).json({
    success: false,
    message,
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
