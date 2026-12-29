import { useSyncExternalStore } from 'react';

interface InstallEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
let saved: InstallEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); saved = event as InstallEvent; notify(); });
addEventListener('appinstalled', () => { saved = null; notify(); });

const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const appleTouch = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export type InstallMode = 'prompt' | 'ios' | null;
const mode = (): InstallMode => (standalone() ? null : saved ? 'prompt' : appleTouch ? 'ios' : null);
export const useInstall = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, mode);
export async function install() {
  const event = saved;
  if (!event) return;
  saved = null;
  await event.prompt();
  await event.userChoice;
  notify();
}

export function registerServiceWorker() {
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
  }
}
