const mongoose = require('mongoose');

/**
 * Escapes special RegExp characters to prevent ReDoS attacks.
 */
const escapeRegex = (value) => {
  if (typeof value !== 'string') return '';
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

/**
 * Builds symbol- and separator-insensitive RegExp patterns for product search
 * so queries like "xyz" match "xy/z", "xy-z", or "xy z" safely without ReDoS.
 */
const buildFlexibleSearchPatterns = (value) => {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (!clean) return null;

  const chars = Array.from(clean.replace(/[^a-zA-Z0-9]+/g, '')).slice(0, 60);
  if (chars.length < 2) return null;

  // Use pure ASCII character class so MongoDB PCRE2 never rejects \u escapes
  const sep = '[^a-zA-Z0-9]*';
  const body = chars.map((ch) => escapeRegex(ch)).join(sep);

  return {
    contains: new RegExp(body, 'i'),
    startsWith: new RegExp(`^${sep}${body}`, 'i'),
  };
};

/**
 * Validates whether a string is a legitimate 24-character MongoDB ObjectId.
 */
const isValidObjectId = (id) => {
  if (typeof id !== 'string') return false;
  return /^[a-fA-F0-9]{24}$/.test(id) && mongoose.Types.ObjectId.isValid(id);
};

/**
 * Returns a new plain object containing only whitelisted keys (prevents mass assignment).
 */
const pickFields = (source, allowedFields = []) => {
  const result = {};
  if (!source || typeof source !== 'object' || Array.isArray(source)) return result;
  for (const field of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(source, field) && source[field] !== undefined) {
      result[field] = source[field];
    }
  }
  return result;
};

/**
 * Validates email format cleanly.
 */
const isValidEmail = (email) => {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim();
  return trimmed.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
};

/**
 * Checks if a hostname/IP resolves to loopback, private, link-local, or cloud metadata networks (SSRF protection).
 */
const isPrivateOrLocalHost = (hostname) => {
  const h = String(hostname || '').trim().toLowerCase();
  if (!h) return true;
  if (
    h === 'localhost' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h === '[::1]' ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }

  // IPv4 private/reserved blocks
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) || // Cloud metadata 169.254.169.254
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }

  return false;
};

/**
 * Validates URLs used for images/avatars/website links to prevent stored XSS (javascript:/data:html) and SSRF.
 * Allows relative paths starting with '/', or http(s) URLs. Rejects internal/metadata IPs unless matching configured dev upload host.
 */
const isSafeMediaUrl = (rawUrl, { allowRelative = true, allowHttpLocalDev = true } = {}) => {
  if (!rawUrl) return true;
  if (typeof rawUrl !== 'string') return false;
  const url = rawUrl.trim();
  if (!url) return true;

  // Allow safe root-relative paths (/uploads/..., /images/..., /favicon.svg)
  if (allowRelative && url.startsWith('/') && !url.startsWith('//')) {
    return !/[\r\n<>'"`]/.test(url);
  }

  try {
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (allowHttpLocalDev && (host === 'localhost' || host === '127.0.0.1') && parsed.pathname.startsWith('/uploads/')) {
      return true;
    }
    if (isPrivateOrLocalHost(host)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
};

/**
 * Normalizes scalar string values cleanly.
 */
const asCleanString = (value, maxLength = 500) => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return '';
  return String(value).trim().slice(0, maxLength);
};

/**
 * Sends a safe 500 error response without leaking internal DB/stack details in production.
 */
const sendServerError = (res, err, fallbackMessage = 'An internal server error occurred. Please try again later.') => {
  const isProd = process.env.NODE_ENV === 'production';
  const message = isProd ? fallbackMessage : (err?.message || fallbackMessage);
  return res.status(500).json({ success: false, message });
};

module.exports = {
  escapeRegex,
  buildFlexibleSearchPatterns,
  isValidObjectId,
  pickFields,
  isValidEmail,
  isPrivateOrLocalHost,
  isSafeMediaUrl,
  asCleanString,
  sendServerError,
};
