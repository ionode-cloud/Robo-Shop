import { useState, useEffect } from 'react';
import api from './api';

const CLIENT_ID_STORAGE_KEY = 'cd_notify_client_id';
const SUBSCRIBED_CACHE_KEY = 'cd_restock_subscribed_ids';
const EVENT_NAME = 'restockSubscriptionsUpdated';

let pendingSet = new Set();
let loadPromise = null;
let appOpenCheckPromise = null;

try {
  const cached = JSON.parse(localStorage.getItem(SUBSCRIBED_CACHE_KEY) || '[]');
  if (Array.isArray(cached)) {
    pendingSet = new Set(cached.map(String));
  }
} catch {
  pendingSet = new Set();
}

const persistPendingSet = () => {
  try {
    localStorage.setItem(SUBSCRIBED_CACHE_KEY, JSON.stringify(Array.from(pendingSet)));
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new Event(EVENT_NAME));
};

export const getNotifyClientId = () => {
  try {
    let existing = localStorage.getItem(CLIENT_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 14)}`;
    localStorage.setItem(CLIENT_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `guest_${Date.now().toString(36)}`;
  }
};

export const ensureRestockSubscriptionsLoaded = () => {
  if (!loadPromise) {
    const clientId = getNotifyClientId();
    loadPromise = api
      .get(`/stock-notifications/my?clientId=${encodeURIComponent(clientId)}`)
      .then(({ data }) => {
        if (data?.success && Array.isArray(data.pendingProductIds)) {
          pendingSet = new Set(data.pendingProductIds.map(String));
          persistPendingSet();
        }
        return data;
      })
      .catch(() => null);
  }
  return loadPromise;
};

export const checkRestockPopupOnAppOpen = () => {
  if (!appOpenCheckPromise) {
    const clientId = getNotifyClientId();
    appOpenCheckPromise = ensureRestockSubscriptionsLoaded()
      .then(async (data) => {
        const alerts = Array.isArray(data?.restockedAlerts) ? data.restockedAlerts : [];
        if (alerts.length === 0) return [];

        const notificationIds = alerts.map((a) => a._id).filter(Boolean);
        if (notificationIds.length > 0) {
          await api
            .post('/stock-notifications/acknowledge', { notificationIds, clientId })
            .catch(() => {});
        }
        return alerts;
      })
      .catch(() => []);
  }
  return appOpenCheckPromise;
};

export const subscribeToRestockAlert = async (product) => {
  const productId = String(product?._id || product?.id || '');
  if (!productId) return { ok: false };

  const clientId = getNotifyClientId();
  const { data } = await api.post('/stock-notifications/subscribe', {
    productId,
    clientId,
  });

  if (data?.subscribed) {
    pendingSet.add(productId);
    persistPendingSet();
    window.dispatchEvent(
      new CustomEvent('showToast', {
        detail: {
          type: 'success',
          message: data.message || `You'll be notified when '${product.name}' is back in stock!`,
        },
      })
    );
    return { ok: true, subscribed: true };
  }

  if (data?.alreadyInStock) {
    pendingSet.delete(productId);
    persistPendingSet();
    window.dispatchEvent(
      new CustomEvent('showToast', {
        detail: {
          type: 'success',
          message: data.message || `'${product.name}' is back in stock!`,
        },
      })
    );
    return { ok: true, alreadyInStock: true };
  }

  return { ok: false };
};

export const useRestockSubscription = (productId, isOutOfStock) => {
  const pid = String(productId || '');
  const [subscribed, setSubscribed] = useState(() => (pid ? pendingSet.has(pid) : false));
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOutOfStock || !pid) {
      setSubscribed(false);
      return undefined;
    }

    ensureRestockSubscriptionsLoaded();
    const sync = () => setSubscribed(pendingSet.has(pid));
    sync();

    window.addEventListener(EVENT_NAME, sync);
    window.addEventListener('userLogin', () => {
      loadPromise = null;
      ensureRestockSubscriptionsLoaded();
    });
    return () => {
      window.removeEventListener(EVENT_NAME, sync);
    };
  }, [pid, isOutOfStock]);

  const requestNotify = async (product) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await subscribeToRestockAlert(product);
    } catch (err) {
      window.dispatchEvent(
        new CustomEvent('showToast', {
          detail: {
            type: 'error',
            message: err?.response?.data?.message || 'Unable to save restock alert. Please try again.',
          },
        })
      );
    } finally {
      setSubmitting(false);
    }
  };

  return { subscribed, submitting, requestNotify };
};
