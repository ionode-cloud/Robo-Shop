/**
 * Validates essential environment variables at server startup.
 * Halts startup if critical security or configuration parameters are missing or insecure.
 */
const validateEnv = () => {
  const errors = [];
  const isProd = process.env.NODE_ENV === 'production';

  // 1. Database URI
  if (!process.env.MONGODB_URI) {
    errors.push('MONGODB_URI is required.');
  }

  // 2. JWT Secret
  if (!process.env.JWT_SECRET) {
    errors.push('JWT_SECRET is required.');
  } else if (process.env.JWT_SECRET.length < 32) {
    errors.push('JWT_SECRET must be at least 32 characters long for cryptographic security.');
  }

  // 3. Port Check
  const port = Number(process.env.PORT);
  if (process.env.PORT && (isNaN(port) || port <= 0 || port > 65535)) {
    errors.push('PORT must be a valid number between 1 and 65535.');
  }

  // 4. Production specific checks
  if (isProd) {
    if (!process.env.FRONTEND_URL) {
      console.warn('⚠️ WARNING: FRONTEND_URL is not set in production. CORS might restrict authorized clients.');
    }
    if (!process.env.JWT_REFRESH_SECRET) {
      console.warn('⚠️ WARNING: JWT_REFRESH_SECRET is not set separately; using JWT_SECRET fallback.');
    }
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
      console.warn('⚠️ WARNING: Razorpay keys are not configured in production. Online payments will fail.');
    }
  }

  if (errors.length > 0) {
    console.error('❌ Environment Configuration Validation Failed:');
    errors.forEach((err) => console.error(`   - ${err}`));
    process.exit(1);
  }

  console.log('✅ Environment configuration validated successfully.');
};

module.exports = validateEnv;
