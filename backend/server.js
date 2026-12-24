const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const compression = require('compression');
const cookieParser = require('cookie-parser');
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
app.set('trust proxy', 1);

// ── Security Headers & Middleware ──
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  hidePoweredBy: true,
  noSniff: true,
  frameguard: { action: 'deny' },
  hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'none'"],
      formAction: ["'none'"],
    },
  },
}));

app.use((req, res, next) => {
  if (req.method === 'TRACE' || req.method === 'TRACK') {
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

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

const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === '/webhook',
  message: { success: false, message: 'Too many payment requests. Please wait a moment and try again.' },
});

const webhookLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Webhook rate limit reached.' },
});

const stockNotifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many stock notification requests. Please try again later.' },
});

// Apply rate limiters
app.use('/api/', apiLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/admin/login', authLimiter);
app.use('/api/auth/mfa/verify-login', authLimiter);
app.use('/api/auth/refresh', authLimiter);
app.use('/api/contact', contactLimiter);
app.use('/api/upload', uploadLimiter);
app.use('/api/payment/webhook', webhookLimiter);
app.use('/api/payment', paymentLimiter);
app.use('/api/stock-notifications', stockNotifyLimiter);

// Serve uploaded files statically with security headers (nosniff and strict CSP)
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
  setHeaders: (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; media-src 'self'; img-src 'self'");
  }
}));
app.use('/uploads', (_req, res) => {
  res.status(404).json({ success: false, message: 'Uploaded file not found' });
});

// ── Middleware ──
const { buildAllowedOrigins, isOriginAllowed } = require('./config/cors');
const allowedOrigins = buildAllowedOrigins();

app.use(cors({
  origin: function (origin, callback) {
    if (isOriginAllowed(origin, allowedOrigins)) {
      callback(null, true);
    } else {
      console.warn(`CORS blocked request from origin: ${origin}`);
      callback(null, false);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-CSRF-Token', 'X-Auth-Scope']
}));

app.use(cookieParser());
app.use(compression({ threshold: 1024 }));

// Razorpay Webhook MUST read untouched raw bytes before express.json() and csrfProtect
const { handleRazorpayWebhook } = require('./controllers/paymentController');
const validateWebhookContentType = (req, res, next) => {
  if (!req.is('application/json')) {
    return res.status(415).json({
      success: false,
      message: 'Unsupported Media Type: Razorpay webhook expects application/json.',
    });
  }
  next();
};
app.post(
  '/api/payment/webhook',
  validateWebhookContentType,
  express.raw({ type: 'application/json', limit: '512kb' }),
  handleRazorpayWebhook
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Input sanitization against NoSQL injection, Prototype Pollution, and HPP
const { sanitizeInput } = require('./middleware/sanitizeMiddleware');
app.use(sanitizeInput);

// CSRF protection for state-changing requests
const { csrfProtect } = require('./middleware/csrfMiddleware');
app.use('/api/', csrfProtect);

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
app.use('/api/price-details', require('./routes/priceDetailRoutes'));
app.use('/api/stock-notifications', require('./routes/stockNotificationRoutes'));

// ── Health Check (Sanitized) ──
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: '🤖 ComponentsDukan API is running',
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

  let statusCode = err.statusCode;
  if (!statusCode) {
    if (err.name === 'ValidationError' || err.name === 'CastError') statusCode = 400;
    else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') statusCode = 401;
    else if (err.type === 'entity.too.large') statusCode = 413;
    else statusCode = 500;
  }

  const message = (process.env.NODE_ENV === 'production' && statusCode >= 500)
    ? 'An internal server error occurred. Please try again later.'
    : (err.name === 'CastError' ? 'Invalid resource identifier' : (err.message || 'Internal Server Error'));

  res.status(statusCode).json({
    success: false,
    message,
  });
});

// ── Start Server ──
const http = require('http');
const { initSocket } = require('./config/socket');

const PORT = process.env.PORT || 5226;

const server = http.createServer(app);
server.requestTimeout = 30000;
server.headersTimeout = 35000;
server.keepAliveTimeout = 65000;
initSocket(server, allowedOrigins);

server.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT} in ${process.env.NODE_ENV} mode`);
});
