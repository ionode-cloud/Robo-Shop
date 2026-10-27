/**
 * Deep sanitization middleware against NoSQL Injection and Prototype Pollution.
 * Recursively removes any keys starting with '$' or containing '.' from req.body, req.query, and req.params.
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

const sanitizeInput = (req, res, next) => {
  if (req.body) sanitize(req.body);
  if (req.params) sanitize(req.params);
  if (req.query) sanitize(req.query);
  next();
};

module.exports = { sanitizeInput, sanitize };
