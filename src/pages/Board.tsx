import { useState } from 'react';
import { BoardForm } from '../components/BoardForm';
import { Confirm, Dialog, Empty, messageOf, PersonLink, useTitle } from '../components/bits';
import { Lock } from '../components/icons';
import { PinFeed } from '../components/Masonry';
import * as api from '../lib/api';
import { clearFeeds, useAsync } from '../lib/feed';
import { navigate } from '../lib/router';
import { useSession } from '../lib/session';

export function BoardPage({ id }: { id: string }) {
  const { userId, me, say } = useSession();
  const board = useAsync(`board:${id}:${userId}`, () => api.getBoard(id));
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null);
  const [busy, setBusy] = useState(false);
  useTitle(board.data?.name);
  if (board.error) return <Empty title="This board didn’t load" action={{ label: 'Try again', onClick: board.reload }}>{board.error}</Empty>;
  if (board.loading && !board.data) return <p className="loading" role="status">Loading board…</p>;
  if (!board.data) return <Empty title="This board isn’t available" action={{ label: 'See the latest pins', href: '/' }}>It was deleted, or its owner keeps it private.</Empty>;
  const b = board.data;
  const mine = b.owner_id === userId;
  const remove = async () => {
    setBusy(true);
    try { await api.deleteBoard(id); clearFeeds(); say('Board deleted'); navigate(me ? `/u/${me.username}` : '/', { replace: true }); } catch (e) { say(messageOf(e)); setBusy(false); }
  };
  return (
    <>
      <header className="page-head">
        <h1>{b.name}</h1>
        {b.description && <p className="prose">{b.description}</p>}
        <div className="row">
          <PersonLink person={b.owner} />
          {b.is_private && <span className="private-note"><Lock size={16} />Only you can see this board</span>}
          {mine && <><button className="button quiet" onClick={() => setDialog('edit')}>Edit</button><button className="button quiet" onClick={() => setDialog('delete')}>Delete</button></>}
        </div>
      </header>
      <PinFeed feedKey={`board:${id}:${userId}`} load={(cursor) => api.pinsOn(id, cursor)}
        empty={mine ? <Empty title="This board is empty" action={{ label: 'Create a pin here', href: `/create?board=${id}` }}>Press Save on any pin to add it, or upload something of your own.</Empty> : <Empty title="This board is empty" />} />
      {dialog === 'edit' && (
        <Dialog title="Edit board" onClose={() => setDialog(null)}>
          <BoardForm initial={{ name: b.name, description: b.description, is_private: b.is_private }} label="Save changes"
            onSubmit={async (fields) => { await api.updateBoard(id, fields); setDialog(null); board.reload(); say('Changes saved'); }} />
        </Dialog>
      )}
      {dialog === 'delete' && <Confirm title="Delete this board?" label="Delete board" busy={busy} onConfirm={() => void remove()} onClose={() => setDialog(null)}>The pins on it stay on Bower. The board itself can’t be brought back.</Confirm>}
    </>
  );
}
