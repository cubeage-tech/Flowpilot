import React, { useEffect, useState } from 'react';
import { Bug, Camera, CheckCircle2, Clock, CornerDownRight, Maximize2, Send, Terminal, X } from 'lucide-react';
import { apiUrl } from '../../config/api';

interface BugReply {
  id: number;
  bugId?: string;
  qaBugReportId?: number;
  senderName: string;
  senderRole: string;
  message: string;
  time?: string;
  createdAt?: string;
}

interface Mention {
  id: number;
  initials: string;
  name: string;
  task: string;
  message: string;
  time: string;
  unread: boolean;
  bugId?: string;
  title?: string;
  projectId?: number;
  projectName?: string;
  linkedTaskId?: string;
  environment?: string;
  severity?: string;
  assignedTo?: string;
  createdBy?: string;
  stepsToReproduce?: string;
  screenshot?: string;
  status?: string;
  createdAt?: string;
  replies?: BugReply[];
}

const API_URL = apiUrl('/api/developer/mentions');
const META_CHIP_CLS = 'rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700';

const getToken = () => localStorage.getItem('token') || localStorage.getItem('jwt') || localStorage.getItem('accessToken');
const authHeaders = () => {
  const token = getToken();
  return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
};

const getLoggedInUserName = () => {
  try {
    const raw = localStorage.getItem('user') || localStorage.getItem('currentUser') || localStorage.getItem('userData');
    if (raw) {
      const u = JSON.parse(raw);
      return u.name || u.fullName || u.email || 'Developer';
    }
  } catch { /* ignore */ }
  return 'Developer';
};

const getSeverityBadge = (severity?: string) => {
  const s = severity?.toLowerCase() || 'medium';
  if (s.includes('crit')) return 'bg-rose-50 text-rose-700 border-rose-200 font-extrabold';
  if (s.includes('high')) return 'bg-red-50 text-red-600 border-red-200 font-bold';
  if (s.includes('low')) return 'bg-emerald-50 text-emerald-700 border-emerald-200 font-bold';
  return 'bg-amber-50 text-amber-700 border-amber-200 font-bold';
};

export const DeveloperMentions: React.FC = () => {
  const [mentions, setMentions] = useState<Mention[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [replyOpen, setReplyOpen] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [sentReplyId, setSentReplyId] = useState<number | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const fetchMentions = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await fetch(API_URL, { headers: authHeaders() });
      if (!res.ok) throw new Error(`Failed to fetch mentions (${res.status})`);
      const data = await res.json();
      setMentions(Array.isArray(data) ? data : []);
    } catch (err: any) {
      console.error('Error fetching mentions:', err);
      setError(err?.message || 'Failed to load mentions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchMentions(); }, []);

  const sendReply = async (mentionId: number) => {
    if (!replyText.trim()) return;
    setSendingReply(true);
    const senderName = getLoggedInUserName();
    const message = replyText.trim();
    const body = JSON.stringify({ senderName, senderRole: 'DEVELOPER', message });
    const headers = authHeaders();

    try {
      const res = await fetch(`${API_URL}/${mentionId}/reply`, { method: 'POST', headers, body });
      if (!res.ok) {
        await fetch(apiUrl(`/api/qa/bugs/${mentionId}/replies`), { method: 'POST', headers, body });
      }
      const newReply: BugReply = { id: Date.now(), senderName, senderRole: 'DEVELOPER', message, time: 'Just now' };
      setMentions((prev) => prev.map((m) => (m.id === mentionId ? { ...m, replies: [...(m.replies || []), newReply] } : m)));
      setSentReplyId(mentionId);
      setReplyOpen(null);
      setReplyText('');
      setTimeout(() => setSentReplyId(null), 3000);
    } catch (err) {
      console.error('Error sending reply:', err);
      alert('Failed to send reply. Please try again.');
    } finally {
      setSendingReply(false);
    }
  };

  if (loading) {
    return (
      <div className="w-full rounded-2xl border border-slate-200/80 bg-white p-8 text-center text-xs text-slate-400">
        <div className="mx-auto mb-2 h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-500" />
        Loading bug reports & QA mentions...
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full rounded-2xl border border-rose-100 bg-rose-50 p-6 text-center">
        <p className="text-xs font-medium text-rose-600">{error}</p>
        <button type="button" onClick={fetchMentions} className="mt-3 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50">
          Retry
        </button>
      </div>
    );
  }

  const unreadCount = mentions.filter((m) => m.unread).length;

  return (
    <div className="w-full space-y-4">
      <div className="flex items-center justify-between px-1 text-xs text-slate-500">
        <div>
          <span className="font-extrabold text-slate-800">{unreadCount} unread mentions</span> ·{' '}
          <span>{mentions.length} total bug reports from QA</span>
        </div>
        <span className="text-[11px] text-slate-400">Replies sent here sync directly into QA Engineer's bug view</span>
      </div>

      {mentions.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center text-xs text-slate-400">
          <Bug size={32} className="mx-auto mb-2 text-slate-300" />
          <p className="font-bold text-slate-700">No QA Bug Mentions Found</p>
          <p className="mt-1 text-slate-400">When QA logs bugs assigned to you, full details and screenshots will appear here.</p>
        </div>
      )}

      <div className="space-y-4">
        {mentions.map((m) => (
          <div
            key={m.id}
            className={`rounded-2xl border bg-white p-5 shadow-sm transition-all duration-200 ${
              m.unread ? 'border-amber-300 bg-amber-50/10' : 'border-slate-200/80'
            }`}
          >
            {/* Header */}
            <div className="flex flex-col justify-between gap-2.5 border-b border-slate-100 pb-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-xs font-bold text-white shadow-sm">
                  {m.initials || 'QA'}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">{m.createdBy || m.name || 'QA Engineer'}</span>
                    <span className="rounded border border-indigo-200/60 bg-indigo-50 px-1.5 text-[10px] font-bold text-indigo-700">QA REPORTER</span>
                    {m.unread && <span className="rounded-full bg-amber-500 px-2 text-[9px] font-extrabold text-white">NEW</span>}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Filed bug on project: <span className="font-medium text-slate-600">{m.projectName || 'General'}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto">
                <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-xs font-extrabold text-indigo-700">
                  {m.bugId || `BUG-${m.id}`}
                </span>
                <span className={`rounded-md border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${getSeverityBadge(m.severity)}`}>
                  {m.severity || 'Medium'}
                </span>
                <span className="flex items-center gap-1 text-[11px] text-slate-400"><Clock size={12} /> {m.time}</span>
              </div>
            </div>

            {/* Title & Meta */}
            <div className="mt-3.5 space-y-2">
              <h4 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                <Bug size={16} className="shrink-0 text-rose-500" />
                <span>{m.title || m.task}</span>
              </h4>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {m.environment && <span className={META_CHIP_CLS}>Env: <strong>{m.environment}</strong></span>}
                {m.linkedTaskId && <span className={META_CHIP_CLS}>Linked Task: <strong>{m.linkedTaskId}</strong></span>}
                {m.assignedTo && <span className={META_CHIP_CLS}>Assigned To: <strong>{m.assignedTo}</strong></span>}
                <span className="rounded border border-rose-200/60 bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-600">
                  Status: {m.status || 'Open'}
                </span>
              </div>
            </div>

            {/* Steps to Reproduce */}
            {m.stepsToReproduce && (
              <div className="mt-3 rounded-xl border border-slate-200/90 bg-slate-50/70 p-3.5">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  <Terminal size={13} className="text-slate-500" /> Steps to Reproduce (from QA)
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700">{m.stepsToReproduce}</pre>
              </div>
            )}

            {/* Screenshot */}
            {m.screenshot && (
              <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <Camera size={14} className="text-indigo-600" /> Screenshot Proof Attached by QA
                  </span>
                  <button type="button" onClick={() => setPreviewImage(m.screenshot || null)} className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800">
                    <Maximize2 size={12} /> View Full Image
                  </button>
                </div>
                <div onClick={() => setPreviewImage(m.screenshot || null)} className="group relative max-h-56 cursor-pointer overflow-hidden rounded-lg border border-slate-200 bg-slate-900/5">
                  <img src={m.screenshot} alt="Bug Screenshot" className="max-h-56 w-full object-contain transition group-hover:scale-[1.01]" />
                  <div className="absolute inset-0 flex items-center justify-center bg-slate-950/20 opacity-0 transition group-hover:opacity-100">
                    <span className="flex items-center gap-1.5 rounded-lg bg-slate-900/80 px-3 py-1.5 text-xs font-bold text-white">
                      <Maximize2 size={13} /> Click to Enlarge
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Discussion History */}
            {m.replies && m.replies.length > 0 && (
              <div className="mt-3.5 space-y-2.5 border-t border-slate-100 pt-3">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Discussion History ({m.replies.length})
                </span>
                <div className="space-y-2">
                  {m.replies.map((reply, idx) => {
                    const isDev = reply.senderRole === 'DEVELOPER';
                    return (
                      <div
                        key={reply.id || idx}
                        className={`rounded-xl border p-3 text-xs ${
                          isDev ? 'ml-4 border-teal-100 bg-teal-50/70 text-teal-950 sm:ml-8' : 'mr-4 border-slate-200 bg-slate-50 text-slate-800 sm:mr-8'
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between text-[11px] font-bold">
                          <span className="flex items-center gap-1.5">
                            <span>{reply.senderName}</span>
                            <span className={`rounded px-1.5 text-[9px] font-extrabold ${isDev ? 'bg-teal-200/80 text-teal-800' : 'bg-indigo-100 text-indigo-700'}`}>
                              {isDev ? 'DEVELOPER' : 'QA'}
                            </span>
                          </span>
                          <span className="font-normal text-slate-400">{reply.time || 'Recent'}</span>
                        </div>
                        <p className="whitespace-pre-wrap text-[12px] leading-relaxed">{reply.message}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Reply Form */}
            <div className="mt-4 border-t border-slate-100 pt-3">
              {replyOpen === m.id ? (
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold text-slate-700">Reply to QA ({m.createdBy || 'QA Team'}):</label>
                  <textarea
                    autoFocus
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="e.g. Fixed in commit #a4f2, deploying to Dev for retesting..."
                    rows={3}
                    className="w-full resize-none rounded-xl border border-slate-200 p-3 text-xs text-slate-800 outline-none transition focus:border-teal-400 focus:ring-2 focus:ring-teal-100"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button type="button" onClick={() => { setReplyOpen(null); setReplyText(''); }} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={sendingReply || !replyText.trim()}
                      onClick={() => sendReply(m.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-50"
                    >
                      <Send size={13} /> {sendingReply ? 'Sending…' : 'Send Reply to QA'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => { setReplyOpen(m.id); setReplyText(''); setMentions((prev) => prev.map((x) => (x.id === m.id ? { ...x, unread: false } : x))); }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50/60 px-3.5 py-1.5 text-xs font-bold text-teal-700 transition hover:bg-teal-100/70"
                  >
                    <CornerDownRight size={13} /> Reply to QA
                  </button>
                  {sentReplyId === m.id && (
                    <span className="flex items-center gap-1 text-xs font-bold text-emerald-600">
                      <CheckCircle2 size={14} /> Reply sent directly to QA panel!
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Screenshot Lightbox */}
      {previewImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl bg-white p-2 shadow-2xl">
            <button type="button" onClick={() => setPreviewImage(null)} className="absolute right-4 top-4 z-10 rounded-full bg-slate-900/70 p-2 text-white hover:bg-slate-900">
              <X size={18} />
            </button>
            <div className="max-h-[85vh] overflow-auto p-2">
              <img src={previewImage} alt="Bug Full Screenshot" className="mx-auto max-w-full rounded-lg object-contain" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DeveloperMentions;
