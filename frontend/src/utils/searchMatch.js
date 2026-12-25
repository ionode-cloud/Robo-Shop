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

export const findMatchingSide = (product, query) => {
  const q = String(query || '').trim();
  if (!q || !Array.isArray(product?.sides) || product.sides.length === 0) return null;
  const direct = product.sides.find((s) => s?.name && matchesFlexibleSearch(s.name, q));
  if (direct) return direct;

  // Match individual query tokens (e.g. "test 144" -> variant "Test 144" or "144")
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    return (
      product.sides.find(
        (s) => s?.name && tokens.some((tok) => tok.length >= 2 && matchesFlexibleSearch(s.name, tok))
      ) || null
    );
  }
  return null;
};

export const getEffectiveProductDisplay = (product, query = '') => {
  const sides = Array.isArray(product?.sides) ? product.sides : [];
  const matchedSide = query ? findMatchingSide(product, query) : null;
  const activeSide = matchedSide || (sides.length > 0 ? sides[0] : null);

  const price =
    activeSide && activeSide.price !== undefined && activeSide.price !== null
      ? Number(activeSide.price)
      : Number(product?.price || 0);

  const oldPrice = activeSide
    ? (activeSide.oldPrice && Number(activeSide.oldPrice) > 0 ? Number(activeSide.oldPrice) : null)
    : (product?.oldPrice && Number(product.oldPrice) > 0 ? Number(product.oldPrice) : null);

  const rawProdImg = product?.image && product.image !== '/favicon.svg' ? product.image : '';
  const image = activeSide?.image || rawProdImg || product?.image || '';

  const stockQty =
    activeSide && activeSide.stockQty !== undefined
      ? Number(activeSide.stockQty)
      : (product?.stockQty !== undefined ? Number(product.stockQty) : undefined);

  return { matchedSide, activeSide, price, oldPrice, image, stockQty };
};
