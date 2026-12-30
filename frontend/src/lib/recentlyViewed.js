/* ── Recently Viewed Products Helper (LocalStorage + Live Sync) ── */
import api from './api';

const RECENTLY_VIEWED_KEY = 'robo_recently_viewed';
const SYNC_COOLDOWN_MS = 15000;

let activeSyncPromise = null;
let lastSyncedAt = 0;

export function getRecentlyViewed() {
  try {
    const data = localStorage.getItem(RECENTLY_VIEWED_KEY);
    const parsed = data ? JSON.parse(data) : [];
    return Array.isArray(parsed) ? parsed.filter((p) => p && (p._id || p.id) && p.isActive !== false) : [];
  } catch {
    return [];
  }
}

export function addRecentlyViewed(product) {
  if (!product || (!product._id && !product.id) || product.isActive === false) return;
  try {
    const id = String(product._id || product.id);
    const existing = getRecentlyViewed();
    const filtered = existing.filter((item) => String(item._id || item.id) !== id);
    const updated = [product, ...filtered].slice(0, 20);
    localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event('recentlyViewedUpdated'));
  } catch (err) {
    console.error('Failed to update recently viewed:', err);
  }
}

export function removeRecentlyViewed(productId) {
  if (!productId) return getRecentlyViewed();
  try {
    const targetId = String(productId);
    const existing = getRecentlyViewed();
    const updated = existing.filter((item) => String(item._id || item.id) !== targetId);
    if (updated.length !== existing.length) {
      localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(updated));
      window.dispatchEvent(new Event('recentlyViewedUpdated'));
    }
    return updated;
  } catch {
    return getRecentlyViewed();
  }
}

/**
 * Reconciles cached Recently Viewed items against live active backend products.
 * Automatically removes any product that was deleted or deactivated in admin.
 */
export async function syncRecentlyViewed(force = false) {
  const existing = getRecentlyViewed();
  if (existing.length === 0) return [];

  const validIds = existing
    .map((item) => String(item._id || item.id || '').trim())
    .filter((id) => /^[a-f0-9]{24}$/i.test(id));

  if (validIds.length === 0) {
    try {
      localStorage.removeItem(RECENTLY_VIEWED_KEY);
      window.dispatchEvent(new Event('recentlyViewedUpdated'));
    } catch {
      // Ignore storage failures
    }
    return [];
  }

  const now = Date.now();
  if (!force && activeSyncPromise) {
    return activeSyncPromise;
  }
  if (!force && lastSyncedAt && now - lastSyncedAt < SYNC_COOLDOWN_MS) {
    return existing;
  }

  const runSync = async () => {
    try {
      const { data } = await api.get('/products', {
        params: { ids: validIds.join(','), limit: 50 },
      });

      const liveProducts = Array.isArray(data?.products) ? data.products : null;
      if (!liveProducts) return existing;

      const liveMap = new Map(liveProducts.map((p) => [String(p._id || p.id), p]));
      const reconciled = [];
      for (const item of existing) {
        const id = String(item._id || item.id || '');
        const live = liveMap.get(id);
        if (live && live.isActive !== false) {
          reconciled.push(live);
        }
      }

      lastSyncedAt = Date.now();
      const prevRaw = localStorage.getItem(RECENTLY_VIEWED_KEY);
      const nextRaw = JSON.stringify(reconciled);
      if (prevRaw !== nextRaw) {
        localStorage.setItem(RECENTLY_VIEWED_KEY, nextRaw);
        window.dispatchEvent(new Event('recentlyViewedUpdated'));
      }
      return reconciled;
    } catch {
      return existing;
    } finally {
      activeSyncPromise = null;
    }
  };

  activeSyncPromise = runSync();
  return activeSyncPromise;
}
