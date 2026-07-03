import axios from 'axios';

// Single source of truth for the backend API base URL.
// Set VITE_API_URL in frontend/.env to change it without touching source code.
let baseURL = import.meta.env.VITE_API_URL;

// If the page is loaded over HTTPS, dynamically force HTTPS for the API URL as well
// to prevent "Mixed Content" errors blocked by the browser.
if (typeof window !== 'undefined' && window.location.protocol === 'https:' && baseURL.startsWith('http://')) {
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
        let apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5226/api';
        if (typeof window !== 'undefined' && window.location.protocol === 'https:' && apiBase.startsWith('http://')) {
          apiBase = apiBase.replace(/^http:\/\//, 'https://');
        }
        const serverOrigin = apiBase.replace(/\/api\/?$/, '');
        return `${serverOrigin}${parsed.pathname}`;
      }
    } catch {
      // ignore
    }
    // If it's an external URL, return it as-is (upgrade to https if page is https)
    if (typeof window !== 'undefined' && window.location.protocol === 'https:' && url.startsWith('http://')) {
      return url.replace(/^http:\/\//, 'https://');
    }
    return url;
  }
  if (!url.startsWith('/') && !url.startsWith('data:')) {
    let apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5226/api';
    if (typeof window !== 'undefined' && window.location.protocol === 'https:' && apiBase.startsWith('http://')) {
      apiBase = apiBase.replace(/^http:\/\//, 'https://');
    }
    const serverOrigin = apiBase.replace(/\/api\/?$/, '');
    return `${serverOrigin}/uploads/${url}`;
  }
  return url;
};

export default api;

