import { apiUrl } from '../../../config/api';
import type { BackendUser, Member } from './types';

const BASE = apiUrl('/api/admin');

const headers = (token: string) => ({
  Authorization: `Bearer ${token}`,
  'Content-Type': 'application/json',
});

const getError = async (res: Response, fallback: string) => {
  try {
    return (await res.json())?.message || fallback;
  } catch {
    return fallback;
  }
};

export const getToken = () => localStorage.getItem('token');

export const fetchDepartmentsApi = async (token: string) => {
  const res = await fetch(`${BASE}/departments`, { headers: headers(token) });
  if (!res.ok) throw new Error(`Failed to fetch departments. Status: ${res.status}`);
  return res.json();
};

export const fetchUsersApi = async (token: string): Promise<BackendUser[]> => {
  const res = await fetch(`${BASE}/users`, { headers: headers(token) });
  if (res.status === 401) throw new Error('Your session has expired. Please login again.');
  if (res.status === 403) throw new Error('You do not have permission to access users.');
  if (!res.ok) throw new Error(`Failed to fetch users. Status: ${res.status}`);
  return res.json();
};

export const fetchDeptMembersApi = async (deptId: number, token: string): Promise<Member[]> => {
  const res = await fetch(`${BASE}/departments/${deptId}/members`, { headers: headers(token) });
  if (!res.ok) throw new Error('Failed to fetch department members.');
  return res.json();
};

export const saveDeptApi = async (
  token: string,
  payload: { name: string; head: string; progress: number; members?: number },
  editId?: number | null
) => {
  const url = editId ? `${BASE}/departments/${editId}` : `${BASE}/departments`;
  const res = await fetch(url, { method: editId ? 'PUT' : 'POST', headers: headers(token), body: JSON.stringify(payload) });
  if (!res.ok) throw new Error(await getError(res, editId ? 'Failed to update department.' : 'Failed to create department.'));
  return res.json().catch(() => null);
};

export const deleteDeptApi = async (deptId: number, token: string) => {
  const res = await fetch(`${BASE}/departments/${deptId}`, { method: 'DELETE', headers: headers(token) });
  if (!res.ok) throw new Error(await getError(res, 'Failed to delete department.'));
};

export const addDeptMemberApi = async (deptId: number, user: BackendUser, token: string): Promise<Member | null> => {
  try {
    const res = await fetch(`${BASE}/departments/${deptId}/members`, {
      method: 'POST',
      headers: headers(token),
      body: JSON.stringify({
        fullName: user.name,
        email: user.email,
        employeeId: String(user.employeeId),
        designation: user.designation || user.role || 'Member',
      }),
    });
    return res.ok ? ((await res.json()) as Member) : null;
  } catch {
    return null;
  }
};
