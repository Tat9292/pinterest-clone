import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as api from './api';
import { clearFeeds } from './feed';
import { navigate } from './router';
import type { Pin, Profile } from './types';

interface Session {
  ready: boolean; userId: string | null; me: Profile | null; unread: number;
  refreshMe: () => Promise<void>; setUnread: (n: number) => void;
  /** Runs the action when signed in, otherwise opens the login page and returns here afterwards. */
  gate: (action: () => void) => void;
  saving: Pin | null; openSave: (pin: Pin | null) => void;
  toast: string | null; say: (message: string) => void;
}
const Context = createContext<Session | null>(null);
export const useSession = () => {
  const value = useContext(Context);
  if (!value) throw new Error('useSession needs SessionProvider');
  return value;
};

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [me, setMe] = useState<Profile | null>(null);
  const [unread, setUnread] = useState(0);
  const [saving, setSaving] = useState<Pin | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    api.currentUserId().then((id) => { if (live) { setUserId(id); setReady(true); } }, () => live && setReady(true));
    const stop = api.onUserChange((id) => { if (live) setUserId(id); });
    return () => { live = false; stop(); };
  }, []);

  const refreshMe = useCallback(async () => {
    if (!userId) return setMe(null);
    try { setMe(await api.profileById(userId)); } catch { /* offline: keep what we have */ }
  }, [userId]);

  useEffect(() => {
    clearFeeds();
    void refreshMe();
    if (!userId) return setUnread(0);
    const check = () => { if (document.visibilityState === 'visible') void api.unreadCount().then(setUnread, () => {}); };
    check();
    const timer = setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  }, [userId, refreshMe]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const value = useMemo<Session>(() => {
    const gate = (action: () => void) => {
      if (userId) action();
      else navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
    };
    return {
      ready, userId, me, unread, refreshMe, setUnread, gate, saving, toast, say: setToast,
      openSave: (pin) => (pin ? gate(() => setSaving(pin)) : setSaving(null)),
    };
  }, [ready, userId, me, unread, refreshMe, saving, toast]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
