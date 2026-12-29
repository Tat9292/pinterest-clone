import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { install, useInstall } from '../lib/install';
import { Link, navigate, useLocation } from '../lib/router';
import { useSession } from '../lib/session';
import { Avatar, Dialog } from './bits';
import { Bell, Home, Logo, Person, Plus, Search } from './icons';

export function InstallButton({ className = 'button quiet' }: { className?: string }) {
  const mode = useInstall();
  const [help, setHelp] = useState(false);
  if (!mode) return null;
  return (
    <>
      <button className={className} onClick={() => (mode === 'prompt' ? void install() : setHelp(true))}>Install app</button>
      {help && (
        <Dialog title="Add Bower to your Home Screen" onClose={() => setHelp(false)}>
          <ol><li>Open this page in Safari.</li><li>Tap the Share button.</li><li>Choose “Add to Home Screen”, then tap Add.</li></ol>
        </Dialog>
      )}
    </>
  );
}

function SearchBox() {
  const { path, query } = useLocation();
  const current = path === '/search' ? query.get('q') ?? '' : '';
  const [text, setText] = useState(current);
  useEffect(() => setText(current), [current]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = text.trim();
    if (q) navigate(`/search?q=${encodeURIComponent(q)}`);
  };
  return (
    <form className="search" role="search" onSubmit={submit}>
      <Search size={18} />
      <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search" aria-label="Search pins and people" enterKeyHint="search" />
    </form>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { ready, userId, me, unread } = useSession();
  const { path } = useLocation();
  const [offline, setOffline] = useState(!navigator.onLine);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    addEventListener('online', update);
    addEventListener('offline', update);
    return () => { removeEventListener('online', update); removeEventListener('offline', update); };
  }, []);
  const here = (href: string) => (path === href ? 'page' : undefined);
  const profile = me ? `/u/${me.username}` : '/settings';
  const badge = unread > 0 && <span className="badge">{unread > 99 ? '99+' : unread}</span>;
  const alerts = unread ? `Notifications, ${unread} unread` : 'Notifications';
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <Link className="brand" href="/" aria-label="Bower home"><Logo /><span>Bower</span></Link>
        <SearchBox />
        <nav className="top-nav" aria-label="Account">
          <InstallButton className="button quiet install" />
          {ready && (userId ? (
            <>
              <Link className="button" href="/create" aria-current={here('/create')}><Plus size={18} />Create</Link>
              <Link className="icon-button" href="/notifications" aria-label={alerts} aria-current={here('/notifications')}><Bell />{badge}</Link>
              <Link className="icon-button" href={profile} aria-label="Your profile">{me ? <Avatar person={me} size={34} /> : <Person />}</Link>
            </>
          ) : (
            <><Link className="button quiet" href="/login">Log in</Link><Link className="button" href="/signup">Sign up</Link></>
          ))}
        </nav>
      </header>
      {offline && <p className="offline" role="status">You’re offline. Pictures you’ve already seen may still load.</p>}
      <main id="main" tabIndex={-1}>{children}</main>
      {userId && (
        <nav className="tabs" aria-label="Main">
          <Link href="/" aria-label="Home" aria-current={here('/')}><Home /></Link>
          <Link href="/search" aria-label="Search" aria-current={here('/search')}><Search /></Link>
          <Link href="/create" aria-label="Create a pin" className="tab-create" aria-current={here('/create')}><Plus /></Link>
          <Link href="/notifications" aria-label={alerts} aria-current={here('/notifications')}><Bell />{badge}</Link>
          <Link href={profile} aria-label="Your profile" aria-current={here(profile)}>{me ? <Avatar person={me} size={28} /> : <Person />}</Link>
        </nav>
      )}
    </>
  );
}
