'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AdminUser, TestSession, UserStats } from '@/lib/types';
import { api } from '@/lib/client-api';
import { calculateStats, emptyStats } from '@/lib/progress';
import { getGuestProgress, getTestHistory, recordTestSession, saveGuestProgress } from '@/lib/storage';
type Progress = { history: TestSession[]; bookmarks: string[]; dismissed: string[] };
interface AppState {
  user: AdminUser | null; loading: boolean; error: string; stats: UserStats; history: TestSession[];
  refresh: () => Promise<void>; logout: () => Promise<void>;
  saveSession: (session: TestSession) => Promise<void>;
  bookmark: (id: string) => Promise<void>; dismissMistake: (id: string) => Promise<void>;
}
const Context = createContext<AppState | null>(null);
export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null), [loading, setLoading] = useState(true), [error, setError] = useState('');
  const [progress, setProgress] = useState<Progress>({ history: [], bookmarks: [], dismissed: [] });
  const refresh = useCallback(async () => {
    try {
      const result = await api<{ user: AdminUser | null }>('/api/auth'); setUser(result.user);
      setProgress(result.user ? await api<Progress>('/api/progress') : { history: getTestHistory(), ...getGuestProgress() });
      setError('');
    } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }, []);
  useEffect(() => { const task = setTimeout(() => void refresh(), 0); return () => clearTimeout(task); }, [refresh]);
  const saveSession = async (session: TestSession) => {
    if (!user) recordTestSession(session);
    await refresh();
  };
  const update = async (action: 'bookmark' | 'dismiss', id: string) => {
    if (user) await api('/api/progress', { method: 'POST', body: JSON.stringify({ action, id }) });
    else {
      const current = getGuestProgress();
      if (action === 'bookmark') current.bookmarks = current.bookmarks.includes(id) ? current.bookmarks.filter(k => k !== id) : [...current.bookmarks, id];
      else current.dismissed = [...new Set([...current.dismissed, id])];
      saveGuestProgress(current);
    }
    await refresh();
  };
  const stats = loading ? emptyStats() : calculateStats(progress.history, progress.bookmarks, progress.dismissed);
  return <Context.Provider value={{ user, loading, error, stats, history: progress.history, refresh,
    saveSession, bookmark: id => update('bookmark', id), dismissMistake: id => update('dismiss', id),
    logout: async () => { await api('/api/auth', { method: 'POST', body: JSON.stringify({ action: 'logout' }) }); await refresh(); } }}>
    {error && <div role="alert" className="p-3 bg-rose-50 text-rose-800 text-center">{error} <button onClick={() => void refresh()} className="underline">Retry</button></div>}{children}
  </Context.Provider>;
}
export function useApp(): AppState { const value = useContext(Context); if (!value) throw new Error('AppProvider is required.'); return value; }
