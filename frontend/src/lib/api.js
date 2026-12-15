import axios from 'axios';

// Single source of truth for the backend API base URL.
// Production: https://robo-shop.api.ionode.cloud/api
// Local development: configure VITE_API_URL in frontend/.env

let baseURL =
  import.meta.env.VITE_API_URL ||
  'https://robo-shop.api.ionode.cloud/api';

// Prevent mixed-content errors when frontend is HTTPS.
if (
  typeof window !== 'undefined' &&
  window.location.protocol === 'https:' &&
  baseURL.startsWith('http://')
) {
  baseURL = baseURL.replace(/^http:\/\//, 'https://');
}

const api = axios.create({
  baseURL,
  withCredentials: true,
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
      .get(`${baseURL}/auth/csrf-token`, { withCredentials: true })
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

api.interceptors.response.use(
  (response) => {
    if (response?.data?.csrfToken) {
      setCsrfToken(response.data.csrfToken);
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

export const getMediaUrl = (url) => {
  if (!url) return '';

  if (url.startsWith('http://') || url.startsWith('https://')) {
    try {
      const parsed = new URL(url);

      if (parsed.pathname.startsWith('/uploads/')) {
        let apiBase =
          import.meta.env.VITE_API_URL ||
          'https://robo-shop.api.ionode.cloud/api';

        if (
          typeof window !== 'undefined' &&
          window.location.protocol === 'https:' &&
          apiBase.startsWith('http://')
        ) {
          apiBase = apiBase.replace(/^http:\/\//, 'https://');
        }

        const serverOrigin = apiBase.replace(/\/api\/?$/, '');

        return `${serverOrigin}${parsed.pathname}`;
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

  if (!url.startsWith('/') && !url.startsWith('data:')) {
    let apiBase =
      import.meta.env.VITE_API_URL ||
      'https://robo-shop.api.ionode.cloud/api';

    if (
      typeof window !== 'undefined' &&
      window.location.protocol === 'https:' &&
      apiBase.startsWith('http://')
    ) {
      apiBase = apiBase.replace(/^http:\/\//, 'https://');
    }

    const serverOrigin = apiBase.replace(/\/api\/?$/, '');

    return `${serverOrigin}/uploads/${url}`;
  }

  return url;
};

export default api;

