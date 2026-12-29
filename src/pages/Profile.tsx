import { useState } from 'react';
import { BoardCard } from '../components/BoardCard';
import { BoardForm } from '../components/BoardForm';
import { Avatar, Dialog, Empty, messageOf, plural, useTitle } from '../components/bits';
import { PinFeed } from '../components/Masonry';
import * as api from '../lib/api';
import { clearFeeds, useAsync } from '../lib/feed';
import { Link, navigate } from '../lib/router';
import { useSession } from '../lib/session';

export function ProfilePage({ username, tab }: { username: string; tab: 'boards' | 'pins' }) {
  const { userId, gate, say } = useSession();
  const profile = useAsync(`profile:${username}:${userId}`, async () => {
    const person = await api.profileByName(username);
    if (!person) return null;
    const [stats, boards] = await Promise.all([api.followStats(person.id, userId), api.boardsOf(person.id)]);
    return { person, stats, boards };
  });
  const [creating, setCreating] = useState(false);
  useTitle(profile.data?.person.display_name);
  if (profile.error) return <Empty title="This profile didn’t load" action={{ label: 'Try again', onClick: profile.reload }}>{profile.error}</Empty>;
  if (profile.loading && !profile.data) return <p className="loading" role="status">Loading profile…</p>;
  if (!profile.data) return <Empty title="Nobody here goes by that name" action={{ label: 'Go to the home page', href: '/' }} />;
  const { person, stats, boards } = profile.data;
  const mine = person.id === userId;

  const toggleFollow = () => gate(async () => {
    const on = !stats.isFollowing;
    profile.set({ person, boards, stats: { ...stats, isFollowing: on, followers: stats.followers + (on ? 1 : -1) } });
    try { await (on ? api.follow(person.id) : api.unfollow(userId!, person.id)); clearFeeds(); } catch (e) { profile.set({ person, boards, stats }); say(messageOf(e)); }
  });

  return (
    <>
      <header className="page-head profile">
        <Avatar person={person} size={96} />
        <div>
          <h1>{person.display_name}</h1>
          <p className="muted">@{person.username}</p>
          {person.bio && <p className="prose">{person.bio}</p>}
          <p>{plural(stats.followers, 'follower')}, {stats.following.toLocaleString()} following</p>
          <div className="row">
            {mine
              ? <><button className="button" onClick={() => setCreating(true)}>New board</button><Link className="button quiet" href="/settings">Settings</Link></>
              : <button className={stats.isFollowing ? 'button quiet' : 'button'} onClick={toggleFollow}>{stats.isFollowing ? 'Unfollow' : 'Follow'}</button>}
          </div>
        </div>
      </header>
      <nav className="switch" aria-label="Profile sections">
        <Link href={`/u/${username}`} aria-current={tab === 'boards' ? 'page' : undefined}>Boards</Link>
        <Link href={`/u/${username}?tab=pins`} aria-current={tab === 'pins' ? 'page' : undefined}>Pins</Link>
      </nav>
      {tab === 'boards'
        ? boards.length ? <div className="boards">{boards.map((b) => <BoardCard key={b.id} board={b} />)}</div>
          : mine ? <Empty title="You have no boards yet" action={{ label: 'New board', onClick: () => setCreating(true) }}>Boards hold the pins you save. Make one for each thing you’re collecting.</Empty>
            : <Empty title="No public boards yet" />
        : <PinFeed feedKey={`by:${person.id}:${userId}`} load={(cursor) => api.pinsBy(person.id, cursor)}
            empty={mine ? <Empty title="You haven’t made any pins" action={{ label: 'Create a pin', href: '/create' }} /> : <Empty title="No pins yet" />} />}
      {creating && (
        <Dialog title="New board" onClose={() => setCreating(false)}>
          <BoardForm label="Create board" onSubmit={async (fields) => { const id = await api.createBoard(fields); say('Board created'); navigate(`/board/${id}`); }} />
        </Dialog>
      )}
    </>
  );
}
