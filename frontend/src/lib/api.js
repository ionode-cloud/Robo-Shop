import axios from 'axios';

// Single source of truth for the backend API base URL.
// Production: https://api.componentsdukan.com/api
// Local development: configure VITE_API_URL in frontend/.env

const PRODUCTION_API_URL = 'https://api.componentsdukan.com/api';
const PRODUCTION_SERVER_ORIGIN = 'https://api.componentsdukan.com';

const normalizeApiBaseUrl = (rawUrl) => {
  let apiBase = String(rawUrl || PRODUCTION_API_URL).trim().replace(/\/+$/, '');
  apiBase = apiBase.replace(/\/api\/api(\/.*)?$/i, '/api$1');

  // Prevent mixed-content errors when frontend runs on HTTPS
  if (
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    apiBase.startsWith('http://')
  ) {
    apiBase = apiBase.replace(/^http:\/\//, 'https://');
  }

  return apiBase;
};

const baseURL = normalizeApiBaseUrl(import.meta.env.VITE_API_URL);

const api = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 30000,
});

const CSRF_MUTATING_METHODS = new Set(['post', 'put', 'patch', 'delete']);
let cachedCsrfToken = null;
let csrfFetchPromise = null;
let refreshPromises = { user: null, admin: null };
let adminSessionReadyPromise = Promise.resolve(true);

export const setAdminSessionReadyPromise = (promise) => {
  adminSessionReadyPromise = Promise.resolve(promise).catch(() => false);
};

export const waitForAdminSessionReady = () => adminSessionReadyPromise;

export const refreshAuthSession = async (scope = 'user') => {
  const normalizedScope = scope === 'admin' ? 'admin' : 'user';
  if (!refreshPromises[normalizedScope]) {
    const csrf = readCsrfCookie() || cachedCsrfToken || (await ensureCsrfToken());
    refreshPromises[normalizedScope] = axios
      .post(
        `${baseURL}/auth/refresh`,
        { scope: normalizedScope },
        {
          withCredentials: true,
          timeout: 15000,
          headers: {
            'X-Auth-Scope': normalizedScope,
            ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
          },
        }
      )
      .then((res) => {
        if (res?.data?.csrfToken) setCsrfToken(res.data.csrfToken);
        return res.data;
      })
      .finally(() => {
        refreshPromises[normalizedScope] = null;
      });
  }
  return refreshPromises[normalizedScope];
};

export const setCsrfToken = (token) => {
  if (typeof token === 'string' && token.length >= 32) {
    cachedCsrfToken = token;
  }
};

const readCsrfCookie = () => {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)cd_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
};

export const ensureCsrfToken = async (forceRefresh = false) => {
  if (!forceRefresh) {
    const fromCookie = readCsrfCookie();
    if (fromCookie) {
      cachedCsrfToken = fromCookie;
      return fromCookie;
    }
    if (cachedCsrfToken) return cachedCsrfToken;
  }

  if (!csrfFetchPromise) {
    csrfFetchPromise = axios
      .get(`${baseURL}/auth/csrf-token`, { withCredentials: true, timeout: 15000 })
      .then((res) => {
        const token = res?.data?.csrfToken || readCsrfCookie();
        if (token) cachedCsrfToken = token;
        return cachedCsrfToken;
      })
      .catch(() => null)
      .finally(() => {
        csrfFetchPromise = null;
      });
  }
  return csrfFetchPromise;
};

const isAdminContext = () =>
  typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');

// Attach auth scope & CSRF token (tokens are stored in HttpOnly cookies, never localStorage)
api.interceptors.request.use(async (config) => {
  if (!config.headers) config.headers = {};

  // Prevent accidental duplicate /api/api paths when baseURL already ends with /api
  if (typeof config.url === 'string' && /^\/api(?=\/|$)/i.test(config.url)) {
    config.url = config.url.replace(/^\/api(?=\/|$)/i, '') || '/';
  }

  // Remove any legacy null/undefined Authorization header passed by callers
  const authVal = config.headers.Authorization || config.headers.authorization;
  if (authVal === 'Bearer null' || authVal === 'Bearer undefined' || authVal === 'Bearer ') {
    delete config.headers.Authorization;
    delete config.headers.authorization;
  }

  if (!config.headers['X-Auth-Scope'] && isAdminContext()) {
    config.headers['X-Auth-Scope'] = 'admin';
  }

  const method = String(config.method || 'get').toLowerCase();
  if (CSRF_MUTATING_METHODS.has(method) && !config.headers['X-CSRF-Token']) {
    const csrf = readCsrfCookie() || cachedCsrfToken || (await ensureCsrfToken());
    if (csrf) {
      config.headers['X-CSRF-Token'] = csrf;
    }
  }

  return config;
});

const AUTH_NO_REFRESH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/admin/login',
  '/auth/google-login',
  '/auth/refresh',
  '/auth/logout',
  '/auth/mfa/verify-login',
];

const showPendingApprovalToast = (message) => {
  if (typeof document === 'undefined') return;
  const text = String(message || 'Modification submitted to Admin for permission.');
  window.dispatchEvent(new CustomEvent('subadminPendingApproval', { detail: { message: text } }));

  const existing = document.getElementById('subadmin-approval-toast');
  if (existing) existing.remove();

  const el = document.createElement('div');
  el.id = 'subadmin-approval-toast';
  el.setAttribute('role', 'status');
  el.style.cssText = [
    'position:fixed',
    'bottom:24px',
    'right:24px',
    'z-index:99999',
    'max-width:420px',
    'background:#0E1A30',
    'color:#ffffff',
    'padding:14px 18px',
    'border-radius:14px',
    'border-left:4px solid #F86506',
    'box-shadow:0 16px 40px rgba(14,26,48,0.28)',
    'font-family:system-ui,-apple-system,sans-serif',
    'font-size:13px',
    'line-height:1.45',
    'font-weight:600',
  ].join(';');
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => {
    if (el.parentNode) el.remove();
  }, 5000);
};

api.interceptors.response.use(
  (response) => {
    if (response?.data?.csrfToken) {
      setCsrfToken(response.data.csrfToken);
    }
    if (response?.data?.pendingApproval) {
      showPendingApprovalToast(response.data.message);
    }
    return response;
  },
  async (error) => {
    const originalRequest = error?.config;
    const status = error?.response?.status;
    const reqUrl = String(originalRequest?.url || '');

    if (
      status === 403 &&
      originalRequest &&
      !originalRequest._csrfRetry &&
      /csrf/i.test(String(error?.response?.data?.message || ''))
    ) {
      originalRequest._csrfRetry = true;
      const freshCsrf = await ensureCsrfToken(true);
      if (freshCsrf && originalRequest.headers) {
        originalRequest.headers['X-CSRF-Token'] = freshCsrf;
        return api(originalRequest);
      }
    }

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !AUTH_NO_REFRESH_PATHS.some((path) => reqUrl.includes(path))
    ) {
      originalRequest._retry = true;
      const scope =
        String(originalRequest.headers?.['X-Auth-Scope'] || '').toLowerCase() === 'admin' || isAdminContext()
          ? 'admin'
          : 'user';

      try {
        await refreshAuthSession(scope);
        const freshCsrf = readCsrfCookie() || cachedCsrfToken;
        if (freshCsrf && originalRequest.headers) {
          originalRequest.headers['X-CSRF-Token'] = freshCsrf;
        }
        return api(originalRequest);
      } catch {
        // Refresh failed — clear non-sensitive cached UI state for that scope
        try {
          if (scope === 'admin') {
            localStorage.removeItem('admin_user');
            localStorage.removeItem('admin_token');
            window.dispatchEvent(new Event('adminLogin'));
          } else {
            localStorage.removeItem('user_profile');
            localStorage.removeItem('user_token');
            window.dispatchEvent(new Event('userLogin'));
          }
        } catch {
          // Ignore storage errors
        }
      }
    }

    return Promise.reject(error);
  }
);

const getServerOrigin = () => {
  return normalizeApiBaseUrl(import.meta.env.VITE_API_URL).replace(/\/api\/?$/i, '');
};

export const getMediaUrl = (url) => {
  if (!url) return '';

  const serverOrigin = getServerOrigin();
  const isLocalServerOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(serverOrigin);

  if (url.startsWith('http://') || url.startsWith('https://')) {
    try {
      const parsed = new URL(url);
      const hostname = parsed.hostname.toLowerCase();
      const isUrlLocalHost = hostname === 'localhost' || hostname === '127.0.0.1';
      const isLegacyIonodeHost = /(^|\.)ionode\.cloud$/.test(hostname);

      if (parsed.pathname.startsWith('/uploads/')) {
        if (isLegacyIonodeHost) {
          return `${isLocalServerOrigin ? PRODUCTION_SERVER_ORIGIN : serverOrigin}${parsed.pathname}`;
        }
        if (isUrlLocalHost || !isLocalServerOrigin) {
          return `${serverOrigin}${parsed.pathname}`;
        }
      }

      if (
        url.startsWith('http://') &&
        ((typeof window !== 'undefined' && window.location.protocol === 'https:') ||
          /(^|\.)componentsdukan\.com$/.test(hostname))
      ) {
        return url.replace(/^http:\/\//, 'https://');
      }
    } catch {
      // Ignore invalid URLs
    }

    if (
      typeof window !== 'undefined' &&
      window.location.protocol === 'https:' &&
      url.startsWith('http://')
    ) {
      return url.replace(/^http:\/\//, 'https://');
    }

    return url;
  }

  if (url.startsWith('/uploads/')) {
    return `${serverOrigin}${url}`;
  }

  if (!url.startsWith('/') && !url.startsWith('data:')) {
    return `${serverOrigin}/uploads/${url}`;
  }

  return url;
};

export const handleMediaError = (event, originalUrl) => {
  const img = event?.currentTarget;
  if (!img) return;

  const serverOrigin = getServerOrigin();
  const isLocalServerOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(serverOrigin);

  if (isLocalServerOrigin && !img.dataset.localFallbackTried && originalUrl) {
    try {
      const parsed = new URL(originalUrl);
      if (parsed.pathname.startsWith('/uploads/')) {
        img.dataset.localFallbackTried = '1';
        img.src = `${serverOrigin}${parsed.pathname}`;
        return;
      }
    } catch {
      // Ignore invalid URLs and fall back to default icon
    }
  }

  img.onerror = null;
  img.src = '/favicon.svg';
};

export default api;

