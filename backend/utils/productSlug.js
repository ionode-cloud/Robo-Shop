const crypto = require('crypto');

const toSlugBase = (name) => {
  const cleaned = String(name || 'product')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');

  return cleaned || 'product';
};

const generateShortCode = (length = 6) => {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
};

const generateProductSlug = (name) => `${toSlugBase(name)}-${generateShortCode(6)}`;

const isValidProductSlug = (value) =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 120 &&
  /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);

module.exports = {
  toSlugBase,
  generateProductSlug,
  isValidProductSlug,
};
