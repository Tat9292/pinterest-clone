import { useCallback, useEffect, useRef, useState } from 'react';
import type { Page, Pin } from './types';

interface Feed { items: Pin[]; next: string | null; started: boolean }
const cache = new Map<string, Feed>();
export const clearFeeds = () => cache.clear();
const empty: Feed = { items: [], next: null, started: false };

/** Loads pages of pins and remembers them, so going back shows the same feed at once. */
export function useFeed(key: string, load: (cursor: string | null) => Promise<Page<Pin>>) {
  const [feed, setFeed] = useState<Feed>(() => cache.get(key) ?? empty);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef<string | null>(null);
  const active = useRef(key);
  const loader = useRef(load);
  loader.current = load;

  const more = useCallback(async () => {
    const current = cache.get(key) ?? empty;
    if (busy.current === key || (current.started && !current.next)) return;
    busy.current = key;
    setError(null);
    try {
      const page = await loader.current(current.next);
      const seen = new Set(current.items.map((p) => p.id));
      const next = { items: [...current.items, ...page.items.filter((p) => !seen.has(p.id))], next: page.next, started: true };
      cache.set(key, next);
      if (active.current === key) setFeed(next);
    } catch (e) {
      if (active.current === key) setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      if (busy.current === key) busy.current = null;
    }
  }, [key]);

  useEffect(() => {
    active.current = key;
    const known = cache.get(key);
    setFeed(known ?? empty);
    setError(null);
    if (!known) void more();
  }, [key, more]);

  return { ...feed, error, more };
}

export interface Async<T> { data: T | undefined; error: string | null; loading: boolean; reload: () => void; set: (value: T) => void }
export function useAsync<T>(key: string, load: () => Promise<T>): Async<T> {
  const [state, setState] = useState<{ key: string; data?: T; error: string | null; loading: boolean }>({ key, error: null, loading: true });
  const [tick, setTick] = useState(0);
  const loader = useRef(load);
  loader.current = load;
  useEffect(() => {
    let live = true;
    setState((s) => ({ key, data: s.key === key ? s.data : undefined, error: null, loading: true }));
    loader.current().then(
      (data) => { if (live) setState({ key, data, error: null, loading: false }); },
      (e: unknown) => { if (live) setState({ key, error: e instanceof Error ? e.message : 'Something went wrong.', loading: false }); },
    );
    return () => { live = false; };
  }, [key, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  const set = useCallback((data: T) => setState({ key, data, error: null, loading: false }), [key]);
  const fresh = state.key === key;
  return { data: fresh ? state.data : undefined, error: fresh ? state.error : null, loading: fresh ? state.loading : true, reload, set };
}
