import { useEffect } from 'react';
import { ago, Avatar, Empty, useTitle } from '../components/bits';
import { listNotices, markAllRead, mediaUrl } from '../lib/api';
import { useAsync } from '../lib/feed';
import { Link } from '../lib/router';
import { useSession } from '../lib/session';

const verbs = { like: 'liked', save: 'saved', comment: 'commented on', follow: 'followed you' };

export function NoticesPage() {
  useTitle('Notifications');
  const { userId, setUnread } = useSession();
  const notices = useAsync(`notices:${userId}`, listNotices);
  const loaded = Boolean(notices.data);
  useEffect(() => { if (loaded) markAllRead().then(() => setUnread(0), () => {}); }, [loaded, setUnread]);
  return (
    <div className="narrow">
      <h1>Notifications</h1>
      {notices.error && <Empty title="Notifications didn’t load" action={{ label: 'Try again', onClick: notices.reload }}>{notices.error}</Empty>}
      {notices.data?.length === 0 && <Empty title="Nothing new">You’ll hear about it here when someone follows you, or likes, saves or comments on your pins.</Empty>}
      <ul className="notices">
        {notices.data?.map((n) => (
          <li key={n.id} className={n.read_at ? undefined : 'new'}>
            <Link href={n.pin ? `/pin/${n.pin.id}` : `/u/${n.actor.username}`}>
              <Avatar person={n.actor} size={44} />
              <span className="grow"><strong>{n.actor.display_name}</strong> {verbs[n.kind]}{n.pin && <> <strong>{n.pin.title}</strong></>}<small className="muted">{ago(n.created_at)}</small></span>
              {n.pin?.thumb_path && <img src={mediaUrl(n.pin.thumb_path)} alt="" width={48} height={48} crossOrigin="anonymous" />}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
