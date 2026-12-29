import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Avatar, messageOf, Problem, useTitle } from '../components/bits';
import { InstallButton } from '../components/Shell';
import * as api from '../lib/api';
import { prepareAvatar } from '../lib/media';
import { navigate } from '../lib/router';
import { useSession } from '../lib/session';

export function SettingsPage() {
  useTitle('Settings');
  const { me, userId, refreshMe, say } = useSession();
  const [fields, setFields] = useState({ display_name: '', username: '', bio: '' });
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const loadedFor = useRef<string | null>(null);
  useEffect(() => {
    if (me && loadedFor.current !== me.id) {
      loadedFor.current = me.id;
      setFields({ display_name: me.display_name, username: me.username, bio: me.bio });
    }
  }, [me]);
  if (!me || !userId) return <p className="loading" role="status">Loading settings…</p>;

  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setProblem(null);
    try { await work(); await refreshMe(); say(done); } catch (e) { setProblem(messageOf(e)); }
    setBusy(false);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(() => api.updateProfile(userId, { ...fields, display_name: fields.display_name.trim(), bio: fields.bio.trim() }), 'Changes saved');
  };
  const photo = (chosen: File | undefined) => {
    if (chosen) void run(async () => api.replaceAvatar(userId, await prepareAvatar(chosen), me.avatar_path), 'Photo updated');
  };
  return (
    <div className="narrow">
      <h1>Settings</h1>
      <div className="row">
        <Avatar person={me} size={72} />
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { photo(e.target.files?.[0]); e.target.value = ''; }} />
        <button className="button quiet" disabled={busy} onClick={() => file.current?.click()}>Change photo</button>
      </div>
      <form className="stack" onSubmit={submit}>
        <label>Name<input required maxLength={50} value={fields.display_name} onChange={(e) => setFields({ ...fields, display_name: e.target.value })} /></label>
        <label>Username<input required pattern="[a-z0-9_]{3,24}" title="3 to 24 lowercase letters, numbers or underscores" autoCapitalize="none" value={fields.username} onChange={(e) => setFields({ ...fields, username: e.target.value.toLowerCase() })} /></label>
        <label>About you (optional)<textarea rows={3} maxLength={300} value={fields.bio} onChange={(e) => setFields({ ...fields, bio: e.target.value })} /></label>
        <Problem message={problem} />
        <button className="button" disabled={busy}>Save changes</button>
      </form>
      <div className="row foot">
        <InstallButton />
        <button className="button quiet" onClick={() => void api.signOut().then(() => navigate('/'))}>Log out</button>
      </div>
    </div>
  );
}
