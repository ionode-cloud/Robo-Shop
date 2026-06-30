import axios from 'axios';

// Single source of truth for the backend API base URL.
// Set VITE_API_URL in frontend/.env to change it without touching source code.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
});

export default api;
