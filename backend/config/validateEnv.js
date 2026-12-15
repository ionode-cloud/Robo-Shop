/**
 * Validates essential environment variables at server startup.
 * Halts startup if critical security or configuration parameters are missing or insecure.
 */
const PLACEHOLDER_WEBHOOK_SECRETS = new Set([
  '<new-strong-random-secret>',
  'your_webhook_secret',
  'your_razorpay_webhook_secret',
  'changeme',
  'change_me',
]);

const validateEnv = ({ exitOnError = true } = {}) => {
  const errors = [];
  const warnings = [];
  const isProd = process.env.NODE_ENV === 'production';

  const recordWarning = (msg) => {
    warnings.push(msg);
    console.warn(`⚠️ WARNING: ${msg}`);
  };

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
      recordWarning('FRONTEND_URL is not set in production. CORS might restrict authorized clients.');
    }
    if (!process.env.JWT_REFRESH_SECRET) {
      recordWarning('JWT_REFRESH_SECRET is not set separately; using JWT_SECRET fallback.');
    }
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
      recordWarning('Razorpay keys are not configured in production. Online payments will fail.');
    }

    const webhookSecret = String(process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
    if (!webhookSecret) {
      errors.push('RAZORPAY_WEBHOOK_SECRET is required in production for Razorpay webhook verification.');
    } else if (PLACEHOLDER_WEBHOOK_SECRETS.has(webhookSecret.toLowerCase())) {
      errors.push('RAZORPAY_WEBHOOK_SECRET cannot use a placeholder value in production.');
    } else if (webhookSecret.length < 16) {
      recordWarning('RAZORPAY_WEBHOOK_SECRET should be at least 16 characters of high-entropy random data.');
    }

    if (String(process.env.RAZORPAY_WEBHOOK_SECRET_PREVIOUS || '').trim()) {
      recordWarning(
        'RAZORPAY_WEBHOOK_SECRET_PREVIOUS is active for secret rotation. Remove it from .env once Razorpay Dashboard rotation completes.'
      );
    }
  }

  if (errors.length > 0) {
    console.error('❌ Environment Configuration Validation Failed:');
    errors.forEach((err) => console.error(`   - ${err}`));
    if (exitOnError) {
      process.exit(1);
    }
    return { valid: false, errors, warnings };
  }

  console.log('✅ Environment configuration validated successfully.');
  return { valid: true, errors, warnings };
};

module.exports = validateEnv;
