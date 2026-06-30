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

export default api;

