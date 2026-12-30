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
  const direct = product.sides.find(
    (s) =>
      (s?.name && matchesFlexibleSearch(s.name, q)) ||
      (Array.isArray(s?.subVariants) && s.subVariants.some((sv) => sv?.name && matchesFlexibleSearch(sv.name, q)))
  );
  if (direct) return direct;

  // Match individual query tokens (e.g. "test 144" -> variant "Test 144" or "144")
  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    return (
      product.sides.find(
        (s) =>
          (s?.name && tokens.some((tok) => tok.length >= 2 && matchesFlexibleSearch(s.name, tok))) ||
          (Array.isArray(s?.subVariants) &&
            s.subVariants.some(
              (sv) => sv?.name && tokens.some((tok) => tok.length >= 2 && matchesFlexibleSearch(sv.name, tok))
            ))
      ) || null
    );
  }
  return null;
};

export const getEffectiveProductDisplay = (product, query = '') => {
  const sides = Array.isArray(product?.sides) ? product.sides : [];
  const matchedSide = query ? findMatchingSide(product, query) : null;
  const activeSide = matchedSide || (sides.length > 0 ? sides[0] : null);
  const subVariants = Array.isArray(activeSide?.subVariants) ? activeSide.subVariants : [];
  const q = String(query || '').trim();
  const matchedSubVariant =
    q && subVariants.length > 0
      ? subVariants.find((sv) => sv?.name && matchesFlexibleSearch(sv.name, q)) || null
      : null;
  const activeSubVariant = matchedSubVariant || (subVariants.length > 0 ? subVariants[0] : null);
  const packs =
    Array.isArray(activeSubVariant?.packs) && activeSubVariant.packs.length > 0
      ? activeSubVariant.packs
      : Array.isArray(activeSide?.packs) && activeSide.packs.length > 0
        ? activeSide.packs
        : (Array.isArray(product?.packs) ? product.packs : []);
  const matchedPack =
    q && packs.length > 0
      ? packs.find(
          (p) =>
            (p?.label && matchesFlexibleSearch(p.label, q)) ||
            (p?.packQty !== undefined && String(p.packQty) === q)
        ) || null
      : null;
  const activePack = matchedPack || (packs.length > 0 ? packs[0] : null);

  const price =
    activePack && activePack.price !== undefined && activePack.price !== null
      ? Number(activePack.price)
      : activeSubVariant && activeSubVariant.price !== undefined && activeSubVariant.price !== null
        ? Number(activeSubVariant.price)
        : activeSide && activeSide.price !== undefined && activeSide.price !== null
          ? Number(activeSide.price)
          : Number(product?.price || 0);

  const oldPrice = activePack
    ? (activePack.oldPrice && Number(activePack.oldPrice) > 0 ? Number(activePack.oldPrice) : null)
    : activeSubVariant
      ? (activeSubVariant.oldPrice && Number(activeSubVariant.oldPrice) > 0 ? Number(activeSubVariant.oldPrice) : null)
      : activeSide
        ? (activeSide.oldPrice && Number(activeSide.oldPrice) > 0 ? Number(activeSide.oldPrice) : null)
        : (product?.oldPrice && Number(product.oldPrice) > 0 ? Number(product.oldPrice) : null);

  const rawProdImg = product?.image && product.image !== '/favicon.svg' ? product.image : '';
  const sidePrimaryImg =
    activeSubVariant?.images?.[0] ||
    activeSubVariant?.image ||
    activeSide?.images?.[0] ||
    activeSide?.image;
  const image = sidePrimaryImg || rawProdImg || product?.image || '';

  const stockQty =
    activePack && activePack.stockQty !== undefined
      ? Number(activePack.stockQty)
      : activeSubVariant && activeSubVariant.stockQty !== undefined
        ? Number(activeSubVariant.stockQty)
        : activeSide && activeSide.stockQty !== undefined
          ? Number(activeSide.stockQty)
          : (product?.stockQty !== undefined ? Number(product?.stockQty) : undefined);

  return { matchedSide, activeSide, activeSubVariant, matchedPack, activePack, price, oldPrice, image, stockQty };
};
