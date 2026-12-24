export const normalizeSearchText = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0080-\uFFFF]+/g, '');

export const matchesFlexibleSearch = (target, query) => {
  const rawQuery = String(query || '').trim().toLowerCase();
  if (!rawQuery) return true;
  const rawTarget = String(target || '').toLowerCase();
  if (rawTarget.includes(rawQuery)) return true;
  const normQuery = normalizeSearchText(rawQuery);
  if (normQuery.length < 2) return false;
  return normalizeSearchText(rawTarget).includes(normQuery);
};
