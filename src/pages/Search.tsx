import { Empty, PersonLink, useTitle } from '../components/bits';
import { PinFeed } from '../components/Masonry';
import { latestPins, searchPeople, searchPins } from '../lib/api';
import { useAsync } from '../lib/feed';

export function SearchPage({ q }: { q: string }) {
  useTitle(q ? `Search: ${q}` : 'Search');
  const people = useAsync(`people:${q}`, () => searchPeople(q));
  if (!q) {
    return (
      <>
        <h1 className="section-title">Latest pins</h1>
        <PinFeed feedKey="latest" load={latestPins} empty={<Empty title="No pins to search yet" action={{ label: 'Create a pin', href: '/create' }} />} />
      </>
    );
  }
  return (
    <>
      <h1 className="section-title">Results for “{q}”</h1>
      {people.data && people.data.length > 0 && <ul className="people">{people.data.map((p) => <li key={p.id}><PersonLink person={p} size={40} /></li>)}</ul>}
      <PinFeed feedKey={`search:${q}`} load={(cursor) => searchPins(q, cursor)}
        empty={<Empty title="No pins match that">Try a shorter word, or search for a topic such as “garden” or “ceramics”.</Empty>} />
    </>
  );
}
