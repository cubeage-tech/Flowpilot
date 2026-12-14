const defaultApiUrl = import.meta.env.PROD
  ? 'https://flowpilot-9xed.onrender.com'
  : 'http://localhost:8080';

const rawApiUrl =
  import.meta.env.VITE_API_URL ||
  import.meta.env.API_URL ||
  defaultApiUrl;

/**
 * Base URL for backend API requests, resolved from `VITE_API_URL` or `API_URL`
 * with a local development fallback.
 */
export const API_BASE_URL = rawApiUrl.replace(/\/+$/, '');

/**
 * Builds an absolute backend URL for a given endpoint or download path.
 */
export const apiUrl = (path: string): string =>
  `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
