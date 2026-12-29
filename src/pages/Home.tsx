import { Empty, useTitle } from '../components/bits';
import { Hero } from '../components/Hero';
import { PinFeed } from '../components/Masonry';
import { followingPins, latestPins } from '../lib/api';
import { Link } from '../lib/router';
import { useSession } from '../lib/session';

export function HomePage({ following = false }: { following?: boolean }) {
  const { ready, userId } = useSession();
  useTitle(following ? 'Following' : undefined);
  if (!ready) return null;
  return (
    <>
      {userId ? (
        <nav className="switch" aria-label="Feed">
          <Link href="/" aria-current={following ? undefined : 'page'}>Latest</Link>
          <Link href="/following" aria-current={following ? 'page' : undefined}>Following</Link>
        </nav>
      ) : <Hero />}
      {!userId && <h2 className="section-title">Latest pins</h2>}
      {following
        ? <PinFeed key="following" feedKey={`following:${userId}`} load={followingPins} empty={<Empty title="Nothing here yet" action={{ label: 'See the latest pins', href: '/' }}>Follow people from their profile and their new pins show up here.</Empty>} />
        : <PinFeed key="latest" feedKey="latest" load={latestPins} empty={<Empty title="No pins yet" action={{ label: 'Create a pin', href: '/create' }}>Add a picture or a video and it becomes the first thing people see here.</Empty>} />}
    </>
  );
}
