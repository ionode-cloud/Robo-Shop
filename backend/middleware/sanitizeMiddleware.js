/**
 * Deep sanitization middleware against NoSQL Injection, Prototype Pollution,
 * and HTTP Parameter Pollution (HPP).
 */
const sanitize = (obj) => {
  if (!obj || typeof obj !== 'object') return obj;

  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      obj[i] = sanitize(obj[i]);
    }
    return obj;
  }

  for (const key of Object.keys(obj)) {
    // Prevent prototype pollution
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      delete obj[key];
      continue;
    }

    // Strip MongoDB query operators ($gt, $ne, $regex injection in raw query objects)
    if (key.startsWith('$') || key.includes('.')) {
      delete obj[key];
      continue;
    }

    // Recursively sanitize nested objects
    if (typeof obj[key] === 'object' && obj[key] !== null) {
      sanitize(obj[key]);
    }
  }

  return obj;
};

/**
 * Prevent HTTP Parameter Pollution on req.query by collapsing duplicate scalar query params
 * (e.g. ?search=a&search=b or ?search[$ne]=1) to the last scalar value or deleting objects.
 */
const sanitizeQueryParams = (query) => {
  if (!query || typeof query !== 'object') return;
  for (const key of Object.keys(query)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype' || key.startsWith('$') || key.includes('.')) {
      delete query[key];
      continue;
    }

    const val = query[key];
    if (Array.isArray(val)) {
      const lastScalar = [...val].reverse().find((item) => typeof item !== 'object' || item === null);
      query[key] = lastScalar !== undefined ? String(lastScalar) : '';
    } else if (val && typeof val === 'object') {
      delete query[key];
    }
  }
};

const sanitizeInput = (req, res, next) => {
  if (req.body) sanitize(req.body);
  if (req.params) sanitize(req.params);
  if (req.query) sanitizeQueryParams(req.query);
  next();
};

module.exports = { sanitizeInput, sanitize, sanitizeQueryParams };
