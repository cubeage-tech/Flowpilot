import {
  normalizeRole,
  ROLE_DASHBOARD_PATHS,
  ROUTE_PATHS,
  USER_ROLES,
  type UserRole,
} from '../routes/routes';

const TOKEN_KEYS = ['token', 'accessToken', 'jwtToken', 'authToken', 'jwt'] as const;

const SESSION_STORAGE_KEYS = [
  ...TOKEN_KEYS,
  'role',
  'name',
  'email',
  'id',
  'userId',
  'department',
  'phone',
  'bio',
  'developerName',
  'projectId',
  'currentUser',
  'user',
  'userData',
] as const;

const VALID_ROLES = new Set<string>(Object.values(USER_ROLES));

export interface JwtPayload {
  sub?: string;
  role?: string;
  exp?: number;
  iat?: number;
  [key: string]: unknown;
}

export interface AuthenticatedSession {
  token: string;
  role: UserRole;
}

/**
 * Retrieves the active bearer token from storage if present.
 */
export function getAuthToken(): string | null {
  for (const key of TOKEN_KEYS) {
    const local = localStorage.getItem(key);
    if (local) return local;
    const session = sessionStorage.getItem(key);
    if (session) return session;
  }
  return null;
}

/**
 * Safely decodes the payload JSON of a JWT without external dependencies.
 */
export function parseJwtPayload(token: string): JwtPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = atob(padded);
    return JSON.parse(json) as JwtPayload;
  } catch {
    return null;
  }
}

/**
 * Checks whether a stored JWT is structurally valid and has not expired.
 */
export function isTokenValid(token: string | null): boolean {
  if (!token) return false;
  const payload = parseJwtPayload(token);
  if (!payload || typeof payload.exp !== 'number') return false;
  return payload.exp * 1000 > Date.now();
}

/**
 * Clears all authentication and user session keys from browser storage.
 */
export function clearAuthStorage(): void {
  for (const key of SESSION_STORAGE_KEYS) {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  }
}

/**
 * Resolves the canonical dashboard route for a normalized role, or `/login` if unknown.
 */
export function getDashboardPathForRole(role: string | null | undefined): string {
  const norm = normalizeRole(role);
  if (VALID_ROLES.has(norm)) {
    return ROLE_DASHBOARD_PATHS[norm as UserRole];
  }
  return ROUTE_PATHS.LOGIN;
}

/**
 * Returns the active authenticated session when a non-expired JWT and recognized role exist.
 * Automatically clears stale or invalid session data.
 */
export function getAuthenticatedSession(): AuthenticatedSession | null {
  const token = getAuthToken();
  if (!isTokenValid(token)) {
    if (token || localStorage.getItem('role') || localStorage.getItem('currentUser')) {
      clearAuthStorage();
    }
    return null;
  }

  const payload = parseJwtPayload(token!);
  let storedUserRole: string | undefined;
  try {
    const rawUser = localStorage.getItem('currentUser');
    if (rawUser) {
      storedUserRole = (JSON.parse(rawUser) as { role?: string })?.role;
    }
  } catch {
    storedUserRole = undefined;
  }

  const candidateRole =
    (typeof payload?.role === 'string' && payload.role) ||
    localStorage.getItem('role') ||
    storedUserRole ||
    '';

  const normalizedRole = normalizeRole(candidateRole);
  if (!VALID_ROLES.has(normalizedRole)) {
    clearAuthStorage();
    return null;
  }

  return {
    token: token!,
    role: normalizedRole as UserRole,
  };
}
