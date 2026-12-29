import { useEffect, useRef, type ReactNode } from 'react';
import { avatarUrl } from '../lib/api';
import { Link } from '../lib/router';
import type { Person } from '../lib/types';
import { Close } from './icons';

export function Avatar({ person, size = 32 }: { person: Pick<Person, 'display_name' | 'avatar_path'>; size?: number }) {
  return person.avatar_path
    ? <img className="avatar" src={avatarUrl(person.avatar_path)} width={size} height={size} alt="" crossOrigin="anonymous" />
    : <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.45 }} aria-hidden="true">{[...person.display_name][0]?.toUpperCase()}</span>;
}

export const PersonLink = ({ person, size = 32 }: { person: Person; size?: number }) => (
  <Link className="person" href={`/u/${person.username}`}><Avatar person={person} size={size} /><span>{person.display_name}</span></Link>
);

interface Action { label: string; href?: string; onClick?: () => void }
export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: Action }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action && (action.href
        ? <Link className="button" href={action.href}>{action.label}</Link>
        : <button className="button" onClick={action.onClick}>{action.label}</button>)}
    </div>
  );
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="dialog-title" onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="dialog-body">
        <header><h2 id="dialog-title">{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close"><Close /></button></header>
        {children}
      </div>
    </dialog>
  );
}

export function Confirm({ title, children, label, busy, onConfirm, onClose }: {
  title: string; children: ReactNode; label: string; busy: boolean; onConfirm: () => void; onClose: () => void;
}) {
  return (
    <Dialog title={title} onClose={onClose}>
      <p>{children}</p>
      <div className="row end">
        <button className="button quiet" onClick={onClose}>Keep it</button>
        <button className="button danger" disabled={busy} onClick={onConfirm}>{label}</button>
      </div>
    </Dialog>
  );
}

export const Problem = ({ message }: { message: string | null }) => (message ? <p className="problem" role="alert">{message}</p> : null);

export function useTitle(title: string | undefined) {
  useEffect(() => { document.title = title ? `${title} | Bower` : 'Bower'; }, [title]);
}

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto', style: 'short' });
export function ago(iso: string) {
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000;
  for (const [unit, size] of [['day', 86400], ['hour', 3600], ['minute', 60]] as const) {
    if (Math.abs(seconds) >= size) {
      return unit === 'day' && Math.abs(seconds) > 30 * size
        ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
        : relative.format(Math.round(seconds / size), unit);
    }
  }
  return 'just now';
}
export const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.');
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
