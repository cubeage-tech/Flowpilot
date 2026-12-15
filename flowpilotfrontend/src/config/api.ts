const envApiUrl = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.API_URL ||
  ''
).trim();

const isBrowserLocalhost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1');

const pointsToLocalhost =
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(envApiUrl);

const rawApiUrl =
  envApiUrl && (isBrowserLocalhost || !pointsToLocalhost)
    ? envApiUrl
    : isBrowserLocalhost
      ? 'http://localhost:8080'
      : 'https://flowpilot-9xed.onrender.com';

/**
 * Base URL for backend API requests, resolved from `VITE_API_URL` or `API_URL`
 * with a local development fallback and protection against leaking `localhost`
 * into non-local production hosts.
 */
export const API_BASE_URL = rawApiUrl.replace(/\/+$/, '');

/**
 * Builds an absolute backend URL for a given endpoint or download path.
 */
export const apiUrl = (path: string): string =>
  `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
