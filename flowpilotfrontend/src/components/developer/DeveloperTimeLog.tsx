import React, { useEffect, useState } from 'react';
import { apiUrl } from '../../config/api';

interface TimeEntry {
  id: number;
  date: string;
  task: string;
  hours: number;
  notes: string;
}

interface BackendTimeEntry {
  id: number;
  task: string;
  hours: number;
  notes: string;
  logDate: string;
}

const API_URL = apiUrl('/api/developer/time-logs');
const CARD_CLS = 'rounded-2xl border border-gray-100 bg-white shadow-[0_3px_15px_rgba(0,0,0,0.04)]';
const LABEL_CLS = 'mb-2 block text-xs font-semibold uppercase tracking-wide text-gray-400';
const FIELD_CLS = 'h-11 w-full rounded-xl border border-gray-200 bg-white px-4 text-sm text-gray-700 outline-none transition placeholder:text-gray-400 focus:border-teal-300 focus:ring-2 focus:ring-teal-100';
const TH_CLS = 'px-4 py-3 text-[10.5px] font-bold text-gray-400';

const getToken = () =>
  localStorage.getItem('token') || localStorage.getItem('jwt') || localStorage.getItem('accessToken') ||
  localStorage.getItem('jwtToken') || localStorage.getItem('authToken');

const getAuthHeaders = (json = false): HeadersInit => {
  const token = getToken();
  return { ...(json ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) };
};

const formatDate = (dateString: string) =>
  new Date(`${dateString}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

const fetchWithRetry = async (input: RequestInfo | URL, init: RequestInit, attempts = 2) => {
  let lastError: unknown;
  for (let i = 0; i < attempts; i += 1) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    try {
      return await fetch(input, { ...init, signal: controller.signal });
    } catch (err) {
      lastError = err;
      if (i === attempts - 1) throw err;
    } finally {
      window.clearTimeout(timeout);
    }
  }
  throw lastError;
};

export const DeveloperTimeLog: React.FC = () => {
  const [taskOptions, setTaskOptions] = useState<string[]>([]);
  const [selectedTask, setSelectedTask] = useState('');
  const [hours, setHours] = useState('2.5');
  const [notes, setNotes] = useState('');
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [weeklyTotal, setWeeklyTotal] = useState(0);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchTimeLogs = async () => {
    try {
      const res = await fetchWithRetry(API_URL, { headers: getAuthHeaders() });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          localStorage.removeItem('token');
          throw new Error('Session expired. Please log in again.');
        }
        throw new Error(`Failed to load time logs (${res.status})`);
      }
      const data: { entries?: BackendTimeEntry[]; weeklyTotal?: number } = await res.json();
      const raw = Array.isArray(data?.entries) ? data.entries : [];
      setEntries(raw.map((e) => ({ id: e.id, date: formatDate(e.logDate), task: e.task, hours: Number(e.hours), notes: e.notes })));
      setWeeklyTotal(Number(data?.weeklyTotal ?? 0));
    } catch (err) {
      console.error('Error loading time logs:', err);
      setStatus(
        err instanceof Error && err.name === 'AbortError'
          ? 'Time log service timed out. Please try again.'
          : err instanceof TypeError
          ? 'Unable to reach time log service. Please check that the backend is running.'
          : err instanceof Error
          ? err.message
          : 'Failed to load time log history.'
      );
    }
  };

  useEffect(() => {
    let active = true;
    fetch(apiUrl('/api/developer/tasks'), { headers: getAuthHeaders() })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (!active) return;
        const options = (Array.isArray(data) ? data : [])
          .map((t: any) => {
            const key = t.taskKey || (t.id ? `T-${t.id}` : '');
            const title = t.title || t.name || 'Untitled Task';
            return key ? `${key} — ${title}` : title;
          })
          .filter(Boolean);
        setTaskOptions(options);
        if (options.length > 0) setSelectedTask((prev) => prev || options[0]);
      })
      .catch(() => active && setTaskOptions([]));
    fetchTimeLogs();
    return () => { active = false; };
  }, []);

  const handleLogTime = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericHours = Number(hours);
    if (!selectedTask) return setStatus('Please select a task.');
    if (!numericHours || numericHours <= 0) return setStatus('Please enter valid hours.');
    if (!notes.trim()) return setStatus('Please enter notes.');

    try {
      setLoading(true);
      setStatus('');
      const res = await fetchWithRetry(API_URL, {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({ task: selectedTask, hours: numericHours, notes: notes.trim() }),
      });
      if (!res.ok) {
        const text = await res.text();
        let msg = 'Failed to save time log';
        if (text) {
          try { msg = JSON.parse(text).message || msg; } catch { msg = text; }
        }
        throw new Error(msg);
      }
      await fetchTimeLogs();
      setNotes('');
      setHours('2.5');
      setStatus('Time logged successfully.');
      setTimeout(() => setStatus(''), 2500);
    } catch (err: any) {
      console.error('Error saving time log:', err);
      setStatus(err.message || 'Failed to save time log.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full space-y-4">
      {/* Log Time Form */}
      <div className={`${CARD_CLS} p-5`}>
        <h2 className="text-[13.5px] font-bold text-gray-900">Log Time for Today</h2>
        <form onSubmit={handleLogTime} className="mt-3 space-y-3">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1fr_130px]">
            <div>
              <label className={LABEL_CLS}>Task</label>
              <select value={selectedTask} onChange={(e) => setSelectedTask(e.target.value)} className={FIELD_CLS}>
                {taskOptions.length === 0 ? (
                  <option value="">No assigned tasks available</option>
                ) : (
                  taskOptions.map((opt) => <option key={opt} value={opt}>{opt}</option>)
                )}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Hours</label>
              <input type="number" min="0.5" step="0.5" value={hours} onChange={(e) => setHours(e.target.value)} className={FIELD_CLS} />
            </div>
          </div>

          <div>
            <label className={LABEL_CLS}>Notes</label>
            <input type="text" placeholder="What did you work on?" value={notes} onChange={(e) => setNotes(e.target.value)} className={FIELD_CLS} />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-5 py-2 text-sm font-semibold text-white shadow-lg shadow-emerald-100 transition hover:-translate-y-[1px] hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Saving...' : 'Log Time'}
            </button>
            {status && (
              <span className={`text-sm ${status.includes('successfully') ? 'text-emerald-500' : 'text-red-400'}`}>
                {status}
              </span>
            )}
          </div>
        </form>
      </div>

      {/* History */}
      <div className={`${CARD_CLS} overflow-hidden`}>
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <h2 className="text-[13px] font-bold text-gray-900">Time Log History</h2>
          <span className="text-sm font-bold text-teal-400">{weeklyTotal}h this week</span>
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[850px]">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/60 text-left">
                {['DATE', 'TASK', 'HOURS', 'NOTES'].map((h) => <th key={h} className={TH_CLS}>{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td className="px-4 py-4 text-[12px] text-gray-400">{entry.date}</td>
                  <td className="px-4 py-4 text-[12.5px] text-gray-600">{entry.task}</td>
                  <td className="px-4 py-4 text-[14px] font-bold text-teal-400">{entry.hours}h</td>
                  <td className="px-4 py-4 text-[12px] text-gray-400">{entry.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="divide-y divide-gray-100 md:hidden">
          {entries.map((entry) => (
            <div key={entry.id} className="px-4 py-3">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-xs font-semibold text-teal-400">{entry.hours}h</span>
                <span className="text-xs text-gray-400">{entry.date}</span>
              </div>
              <p className="mb-1 text-sm text-gray-600">{entry.task}</p>
              <p className="text-xs text-gray-400">{entry.notes}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default DeveloperTimeLog;
