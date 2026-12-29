import { useEffect, useState, type FormEvent } from 'react';
import { Empty, messageOf, Problem, useTitle } from '../components/bits';
import * as api from '../lib/api';
import { Link, navigate, useLocation } from '../lib/router';
import { useSession } from '../lib/session';

const titles = { login: 'Log in', signup: 'Create an account', forgot: 'Reset your password' };

/** Only ever returns to a page on this site. */
function safeNext(next: string | null) {
  if (!next?.startsWith('/')) return '/';
  const url = new URL(next, location.origin);
  return url.origin === location.origin ? url.pathname + url.search : '/';
}

export function AuthPage({ mode }: { mode: 'login' | 'signup' | 'forgot' }) {
  const { ready, userId } = useSession();
  const { query } = useLocation();
  const next = safeNext(query.get('next'));
  const [form, setForm] = useState({ email: '', password: '', username: '', name: '' });
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  useTitle(titles[mode]);
  useEffect(() => { if (ready && userId) navigate(next, { replace: true }); }, [ready, userId, next]);

  const field = (key: keyof typeof form) => ({ value: form[key], onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }) });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      const email = form.email.trim();
      if (mode === 'login') await api.signIn(email, form.password);
      else if (mode === 'forgot') { await api.sendReset(email); setSent(true); } else {
        if (!(await api.usernameFree(form.username))) throw new Error('That username is taken. Choose another.');
        if (await api.signUp(email, form.password, form.username, form.name.trim())) setSent(true);
      }
    } catch (err) { setProblem(messageOf(err)); }
    setBusy(false);
  };

  if (sent) {
    return (
      <Empty title="Check your email" action={{ label: 'Go to log in', href: '/login' }}>
        {mode === 'forgot' ? `If ${form.email} has an account, a link to choose a new password is on its way.` : `Open the link we sent to ${form.email} to finish creating your account.`}
      </Empty>
    );
  }
  const suffix = query.get('next') ? `?next=${encodeURIComponent(next)}` : '';
  return (
    <div className="auth">
      <h1>{titles[mode]}</h1>
      <form className="stack" onSubmit={submit}>
        {mode === 'signup' && <>
          <label>Name<input required maxLength={50} autoComplete="name" {...field('name')} /></label>
          <label>Username<input required pattern="[a-z0-9_]{3,24}" title="3 to 24 lowercase letters, numbers or underscores" autoCapitalize="none" autoComplete="username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })} /><small>3 to 24 letters, numbers or underscores</small></label>
        </>}
        <label>Email<input required type="email" autoComplete="email" {...field('email')} /></label>
        {mode !== 'forgot' && <label>Password<input required type="password" minLength={mode === 'signup' ? 8 : undefined} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} {...field('password')} />{mode === 'signup' && <small>At least 8 characters</small>}</label>}
        <Problem message={problem} />
        <button className="button big" disabled={busy}>{mode === 'forgot' ? 'Send reset link' : titles[mode]}</button>
      </form>
      {mode === 'login' && <p><Link href="/forgot">Forgot your password?</Link></p>}
      <p className="muted">{mode === 'signup' ? <>Already have an account? <Link href={`/login${suffix}`}>Log in</Link></> : <>New here? <Link href={`/signup${suffix}`}>Create an account</Link></>}</p>
    </div>
  );
}

export function ResetPage() {
  useTitle('Choose a new password');
  const { ready, userId, say } = useSession();
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!ready) return null;
  if (!userId) return <Empty title="This link has expired" action={{ label: 'Send a new link', href: '/forgot' }}>Reset links work once, for a short time.</Empty>;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { await api.setPassword(password); say('Password changed'); navigate('/', { replace: true }); } catch (err) { setProblem(messageOf(err)); setBusy(false); }
  };
  return (
    <div className="auth">
      <h1>Choose a new password</h1>
      <form className="stack" onSubmit={submit}>
        <label>New password<input required type="password" minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /><small>At least 8 characters</small></label>
        <Problem message={problem} />
        <button className="button big" disabled={busy}>Change password</button>
      </form>
    </div>
  );
}
