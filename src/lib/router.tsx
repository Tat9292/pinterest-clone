import { useLayoutEffect, useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react';

// A small history router that puts you back where you were scrolled when you go back.
const listeners = new Set<() => void>();
const positions = new Map<string, number>();
const keyOf = () => (history.state?.key as string | undefined) ?? 'first';
let currentKey = keyOf();
let pendingScroll: number | null = null;
history.scrollRestoration = 'manual';

const notify = () => listeners.forEach((l) => l());

export function navigate(to: string, options: { replace?: boolean } = {}) {
  positions.set(currentKey, scrollY);
  currentKey = Math.random().toString(36).slice(2);
  history[options.replace ? 'replaceState' : 'pushState']({ key: currentKey }, '', to);
  pendingScroll = 0;
  notify();
}

addEventListener('popstate', () => {
  positions.set(currentKey, scrollY);
  currentKey = keyOf();
  pendingScroll = positions.get(currentKey) ?? 0;
  notify();
});

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useLocation = () => {
  const href = useSyncExternalStore(subscribe, () => location.pathname + location.search);
  const url = new URL(href, location.origin);
  return { href, path: url.pathname, query: url.searchParams };
};

export function useScrollRestore(href: string) {
  useLayoutEffect(() => {
    if (pendingScroll === null) return;
    const y = pendingScroll;
    pendingScroll = null;
    scrollTo(0, y);
  }, [href]);
}

export function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const click = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(href);
  };
  return <a href={href} onClick={click} {...rest} />;
}
