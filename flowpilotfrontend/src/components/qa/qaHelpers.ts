export interface StoredUser {
  id?: string | number;
  userId?: string | number;
  employeeId?: string | number;
  name?: string;
  fullName?: string;
  username?: string;
  email?: string;
}

const TOKEN_KEYS = ['token', 'jwt', 'accessToken', 'authToken', 'access_token', 'jwtToken'];
const USER_KEYS = ['currentUser', 'user', 'auth', 'userData', 'loggedInUser'];

export const normalize = (value: unknown): string => String(value ?? '').trim().toLowerCase();

export const extractArray = <T,>(value: any, extraKeys: string[] = []): T[] => {
  if (Array.isArray(value)) return value;
  for (const key of ['data', ...extraKeys, 'testCases', 'bugs', 'content']) {
    if (Array.isArray(value?.[key])) return value[key];
  }
  return [];
};

export const getAuthToken = (): string => {
  for (const key of TOKEN_KEYS) {
    const val = localStorage.getItem(key) || sessionStorage.getItem(key);
    if (val) return val.replace(/^Bearer\s+/i, '');
  }
  for (const key of USER_KEYS) {
    const raw = localStorage.getItem(key) || sessionStorage.getItem(key);
    if (!raw) continue;
    try {
      const p = JSON.parse(raw);
      const token = p?.token || p?.jwt || p?.accessToken || p?.access_token || p?.jwtToken || p?.user?.token;
      if (token) return String(token).replace(/^Bearer\s+/i, '');
    } catch { /* ignore */ }
  }
  return '';
};

export const getAxiosConfig = () => {
  const token = getAuthToken();
  return token ? { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } } : {};
};

export const getAuthHeaders = (): HeadersInit => {
  const token = getAuthToken();
  return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
};

export const getCurrentUser = (): StoredUser | null => {
  for (const key of USER_KEYS) {
    const raw = localStorage.getItem(key) || sessionStorage.getItem(key);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      const u = parsed?.user ?? parsed?.data?.user ?? parsed?.data ?? parsed;
      if (u?.id || u?.userId || u?.employeeId || u?.name || u?.fullName || u?.username || u?.email) return u;
    } catch { /* ignore */ }
  }
  const user: StoredUser = {
    id: localStorage.getItem('userId') || localStorage.getItem('id') || sessionStorage.getItem('userId') || sessionStorage.getItem('id') || undefined,
    userId: localStorage.getItem('userId') || sessionStorage.getItem('userId') || undefined,
    employeeId: localStorage.getItem('employeeId') || sessionStorage.getItem('employeeId') || undefined,
    name: localStorage.getItem('name') || localStorage.getItem('fullName') || sessionStorage.getItem('name') || sessionStorage.getItem('fullName') || undefined,
    fullName: localStorage.getItem('fullName') || sessionStorage.getItem('fullName') || undefined,
    username: localStorage.getItem('username') || sessionStorage.getItem('username') || undefined,
    email: localStorage.getItem('email') || sessionStorage.getItem('email') || undefined,
  };
  return Object.values(user).some((v) => v != null && String(v).trim() !== '') ? user : null;
};

export const belongsToCurrentUser = (
  item: { assignedTo?: unknown; assignedUserId?: unknown; assignedToId?: unknown; assignedToEmail?: unknown; createdBy?: unknown },
  user: StoredUser | null
): boolean => {
  if (!user) return false;
  const uid = user.id ?? user.userId ?? user.employeeId;
  const email = user.email ? normalize(user.email) : '';
  const name = normalize(user.name || user.fullName || user.username || '');
  const targetId = item.assignedUserId ?? item.assignedToId;
  const targetEmail = item.assignedToEmail ? normalize(item.assignedToEmail) : '';

  if (targetId != null && String(targetId).trim() !== '' && uid != null && String(uid).trim() !== '' && String(targetId).trim() === String(uid).trim()) {
    return true;
  }
  if (targetEmail && email && targetEmail === email) return true;
  if (item.assignedTo && String(item.assignedTo).includes('@') && email && normalize(item.assignedTo) === email) return true;
  if (item.createdBy && String(item.createdBy).includes('@') && email && normalize(item.createdBy) === email) return true;
  if (item.assignedTo && name && normalize(item.assignedTo) === name) return true;
  if (item.createdBy && name && normalize(item.createdBy) === name) return true;
  return false;
};

export const getUserDisplay = (user: StoredUser | null) => {
  const userName = user?.name || user?.fullName || user?.username || user?.email || 'QA User';
  const initials = userName.split(' ').filter(Boolean).map((p) => p[0]).join('').slice(0, 2).toUpperCase() || 'QA';
  return { userName, initials };
};

export const QA_ERROR_BOX_CLS = 'mb-3 rounded-[6px] border border-[#ffc9c9] bg-[#fff4f4] px-3 py-2 text-[9px] text-[#ff4b4b]';
export const QA_CARD_CLS = 'rounded-[12px] border border-[#ededed] bg-white shadow-[0_2px_8px_rgba(17,24,39,0.05)]';
