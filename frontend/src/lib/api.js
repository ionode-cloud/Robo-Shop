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
});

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

