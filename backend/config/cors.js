const DEV_LOCAL_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:3000',
];

const PROD_ALLOWED_ORIGINS = [
  'https://robo-shop.ionode.cloud',
  'https://robo-shop-admin.ionode.cloud',
  'https://componentsdukan.com',
  'https://www.componentsdukan.com',
  'https://admin.componentsdukan.com',
];

const parseEnvOrigins = (value) => {
  if (!value) return [];
  return String(value)
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

const buildAllowedOrigins = () => {
  const isProd = process.env.NODE_ENV === 'production';
  const origins = new Set(isProd ? PROD_ALLOWED_ORIGINS : [...DEV_LOCAL_ORIGINS, ...PROD_ALLOWED_ORIGINS]);
  for (const envVar of [process.env.FRONTEND_URL, process.env.ADMIN_URL, process.env.ALLOWED_ORIGINS]) {
    for (const origin of parseEnvOrigins(envVar)) {
      origins.add(origin);
    }
  }
  return Array.from(origins);
};

const isOriginAllowed = (origin, allowedOrigins = buildAllowedOrigins()) => {
  if (!origin) return true;

  const normalizedOrigin = origin.replace(/\/+$/, '').toLowerCase();
  const normalizedAllowed = allowedOrigins.map((url) => url.replace(/\/+$/, '').toLowerCase());

  if (normalizedAllowed.includes(normalizedOrigin)) {
    return true;
  }

  if (process.env.NODE_ENV !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalizedOrigin)) {
    return true;
  }

  return (
    /^https:\/\/([a-z0-9-]+\.)?ionode\.cloud$/.test(normalizedOrigin) ||
    /^https:\/\/([a-z0-9-]+\.)?componentsdukan\.com$/.test(normalizedOrigin)
  );
};

module.exports = {
  buildAllowedOrigins,
  isOriginAllowed,
};
