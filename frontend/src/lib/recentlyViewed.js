/* ── Recently Viewed Products Helper (LocalStorage) ── */
const RECENTLY_VIEWED_KEY = 'robo_recently_viewed';

export function getRecentlyViewed() {
  try {
    const data = localStorage.getItem(RECENTLY_VIEWED_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

export function addRecentlyViewed(product) {
  if (!product || (!product._id && !product.id)) return;
  try {
    const id = String(product._id || product.id);
    const existing = getRecentlyViewed();
    // Filter out existing instance to avoid duplicates
    const filtered = existing.filter(item => String(item._id || item.id) !== id);
    // Unshift new item at top (newest first)
    const updated = [product, ...filtered].slice(0, 20); // Cap at 20 items
    localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event('recentlyViewedUpdated'));
  } catch (err) {
    console.error('Failed to update recently viewed:', err);
  }
}
