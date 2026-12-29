import { useEffect, type ReactNode } from 'react';
import { Shell } from './components/Shell';
import { SaveDialog } from './components/SaveDialog';
import { navigate, useLocation, useScrollRestore } from './lib/router';
import { useSession } from './lib/session';
import { AuthPage, ResetPage } from './pages/Auth';
import { BoardPage } from './pages/Board';
import { CreatePage } from './pages/Create';
import { HomePage } from './pages/Home';
import { NoticesPage } from './pages/Notices';
import { PinPage } from './pages/Pin';
import { ProfilePage } from './pages/Profile';
import { SearchPage } from './pages/Search';
import { SettingsPage } from './pages/Settings';
import { Empty } from './components/bits';

function Private({ children }: { children: ReactNode }) {
  const { ready, userId } = useSession();
  const { href } = useLocation();
  useEffect(() => {
    if (ready && !userId) navigate(`/login?next=${encodeURIComponent(href)}`, { replace: true });
  }, [ready, userId, href]);
  return userId ? children : null;
}

function Route() {
  const { path, query } = useLocation();
  const [, section = '', id = ''] = path.split('/').map(decodeURIComponent);
  switch (section) {
    case '': return <HomePage />;
    case 'following': return <Private><HomePage following /></Private>;
    case 'search': return <SearchPage q={query.get('q') ?? ''} />;
    case 'pin': return <PinPage key={id} id={id} />;
    case 'board': return <BoardPage key={id} id={id} />;
    case 'u': return <ProfilePage key={id} username={id} tab={query.get('tab') === 'pins' ? 'pins' : 'boards'} />;
    case 'create': return <Private><CreatePage /></Private>;
    case 'notifications': return <Private><NoticesPage /></Private>;
    case 'settings': return <Private><SettingsPage /></Private>;
    case 'login': return <AuthPage key="login" mode="login" />;
    case 'signup': return <AuthPage key="signup" mode="signup" />;
    case 'forgot': return <AuthPage key="forgot" mode="forgot" />;
    case 'reset': return <ResetPage />;
    default: return <Empty title="There’s nothing at this address" action={{ label: 'Go to the home page', href: '/' }} />;
  }
}

export function App() {
  const { href } = useLocation();
  const { saving, openSave, toast } = useSession();
  useScrollRestore(href);
  return (
    <>
      <Shell><Route /></Shell>
      {saving && <SaveDialog key={saving.id} pin={saving} onClose={() => openSave(null)} />}
      <div className="toast-area" role="status" aria-live="polite">{toast && <p className="toast">{toast}</p>}</div>
    </>
  );
}
