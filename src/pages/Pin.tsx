import { useState, type FormEvent } from 'react';
import { ago, Avatar, Confirm, Dialog, Empty, messageOf, PersonLink, plural, Problem, useTitle } from '../components/bits';
import { Heart, Lock } from '../components/icons';
import { PinGrid } from '../components/Masonry';
import { cleanPin, PinFieldsForm } from '../components/PinFieldsForm';
import * as api from '../lib/api';
import { clearFeeds, useAsync } from '../lib/feed';
import { Link, navigate } from '../lib/router';
import { useSession } from '../lib/session';
import type { Pin } from '../lib/types';

function EditPin({ pin, onClose, onSaved }: { pin: Pin; onClose: () => void; onSaved: () => void }) {
  const [fields, setFields] = useState<api.PinFields>({
    title: pin.title, description: pin.description, link_url: pin.link_url, alt_text: pin.alt_text, tags: pin.tags, is_private: pin.is_private,
  });
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { await api.updatePin(pin.id, cleanPin(fields)); clearFeeds(); onSaved(); } catch (err) { setProblem(messageOf(err)); setBusy(false); }
  };
  return (
    <Dialog title="Edit pin" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <PinFieldsForm value={fields} onChange={setFields} />
        <Problem message={problem} />
        <button className="button" disabled={busy || !fields.title.trim()}>Save changes</button>
      </form>
    </Dialog>
  );
}

function Comments({ pin }: { pin: Pin }) {
  const { userId, me, gate } = useSession();
  const comments = useAsync(`comments:${pin.id}`, () => api.listComments(pin.id));
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const list = comments.data ?? [];
  const submit = (e: FormEvent) => {
    e.preventDefault();
    gate(async () => {
      setBusy(true);
      setProblem(null);
      try { comments.set([...list, await api.addComment(pin.id, body.trim())]); setBody(''); } catch (err) { setProblem(messageOf(err)); }
      setBusy(false);
    });
  };
  const remove = async (id: string) => {
    setProblem(null);
    try { await api.deleteComment(id); comments.set(list.filter((c) => c.id !== id)); } catch (err) { setProblem(messageOf(err)); }
  };
  return (
    <section className="comments">
      <h2>{list.length ? plural(list.length, 'comment') : 'Comments'}</h2>
      {comments.data && !list.length && <p className="muted">No comments yet. Say what you like about it.</p>}
      <ul>
        {list.map((c) => (
          <li key={c.id}>
            <Link href={`/u/${c.author.username}`} aria-hidden="true" tabIndex={-1}><Avatar person={c.author} size={32} /></Link>
            <div>
              <p><Link href={`/u/${c.author.username}`}><strong>{c.author.display_name}</strong></Link> {c.body}</p>
              <small className="muted">{ago(c.created_at)}{userId && (c.author.id === userId || pin.creator_id === userId) && <button className="text-button" onClick={() => void remove(c.id)}>Delete</button>}</small>
            </div>
          </li>
        ))}
      </ul>
      <Problem message={problem ?? comments.error} />
      <form className="comment-form" onSubmit={submit}>
        {me && <Avatar person={me} size={32} />}
        <input value={body} maxLength={1000} onChange={(e) => setBody(e.target.value)} placeholder="Add a comment" aria-label="Add a comment" />
        <button className="button" disabled={busy || !body.trim()}>Post</button>
      </form>
    </section>
  );
}

export function PinPage({ id }: { id: string }) {
  const { userId, gate, openSave, say } = useSession();
  const pin = useAsync(`pin:${id}:${userId}`, () => api.getPin(id));
  const liked = useAsync(`liked:${id}:${userId}`, async () => (userId ? api.isLiked(id) : false));
  const related = useAsync(`related:${id}`, () => api.relatedPins(id));
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
  const [busy, setBusy] = useState(false);
  useTitle(pin.data?.title);

  if (pin.error) return <Empty title="This pin didn’t load" action={{ label: 'Try again', onClick: pin.reload }}>{pin.error}</Empty>;
  if (pin.loading && !pin.data) return <p className="loading" role="status">Loading pin…</p>;
  if (!pin.data) return <Empty title="This pin isn’t available" action={{ label: 'See the latest pins', href: '/' }}>It was deleted, or its owner keeps it private.</Empty>;
  const p = pin.data;

  const toggleLike = () => gate(async () => {
    const was = Boolean(liked.data);
    const shift = (on: boolean) => { liked.set(on); pin.set({ ...p, like_count: p.like_count + (on ? 1 : 0) - (was ? 1 : 0) }); };
    shift(!was);
    try { await (was ? api.unlike(userId!, id) : api.like(id)); } catch (e) { shift(was); say(messageOf(e)); }
  });
  const share = async () => {
    const data = { title: p.title, url: location.href };
    if (navigator.share) return void navigator.share(data).catch(() => {});
    try { await navigator.clipboard.writeText(data.url); say('Link copied'); } catch { say('Copy the link from the address bar'); }
  };
  const remove = async () => {
    setBusy(true);
    try { await api.deletePin(p); clearFeeds(); say('Pin deleted'); navigate('/', { replace: true }); } catch (e) { say(messageOf(e)); setBusy(false); setDialog(null); }
  };

  return (
    <>
      <article className="pin-page">
        <div className="pin-stage" style={{ background: p.color, aspectRatio: `${p.width} / ${p.height}` }}>
          {p.media_type === 'video'
            ? <video src={api.mediaUrl(p.media_path)} poster={p.thumb_path ? api.mediaUrl(p.thumb_path) : undefined} controls playsInline loop preload="metadata" aria-label={p.alt_text || p.title} />
            : <img src={api.mediaUrl(p.media_path)} alt={p.alt_text || p.title} crossOrigin="anonymous" />}
        </div>
        <div className="pin-info">
          <div className="row">
            <button className={liked.data ? 'button quiet liked' : 'button quiet'} onClick={toggleLike} aria-pressed={Boolean(liked.data)} aria-label={`Like, ${plural(p.like_count, 'like')}`}><Heart filled={liked.data} size={20} />{p.like_count}</button>
            <button className="button quiet" onClick={() => void share()}>Share</button>
            <button className="button push" onClick={() => openSave(p)}>Save</button>
          </div>
          {p.is_private && <p className="private-note"><Lock size={16} />Only you can see this pin</p>}
          <h1>{p.title}</h1>
          {p.description && <p className="prose">{p.description}</p>}
          {p.link_url && <p><a href={p.link_url} target="_blank" rel="noopener noreferrer nofollow ugc">Visit {hostOf(p.link_url)}</a></p>}
          {p.tags.length > 0 && <ul className="chips">{p.tags.map((t) => <li key={t}><Link href={`/search?q=${encodeURIComponent(t)}`}>{t}</Link></li>)}</ul>}
          <div className="byline"><PersonLink person={p.creator} size={40} /><span className="muted">{ago(p.created_at)}{p.save_count > 0 && `, ${plural(p.save_count, 'save')}`}</span></div>
          {p.creator_id === userId && <div className="row"><button className="button quiet" onClick={() => setDialog('edit')}>Edit</button><button className="button quiet" onClick={() => setDialog('delete')}>Delete</button></div>}
          <Comments pin={p} />
        </div>
      </article>
      {related.data && related.data.length > 0 && <><h2 className="section-title">More like this</h2><PinGrid pins={related.data} /></>}
      {dialog === 'edit' && <EditPin pin={p} onClose={() => setDialog(null)} onSaved={() => { setDialog(null); pin.reload(); say('Changes saved'); }} />}
      {dialog === 'delete' && <Confirm title="Delete this pin?" label="Delete pin" busy={busy} onConfirm={() => void remove()} onClose={() => setDialog(null)}>It disappears from every board it was saved to, along with its comments. You can’t undo this.</Confirm>}
    </>
  );
}

function hostOf(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return 'link'; }
}
