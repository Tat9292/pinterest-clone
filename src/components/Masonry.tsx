import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { mediaUrl } from '../lib/api';
import { useFeed } from '../lib/feed';
import { Link } from '../lib/router';
import { useSession } from '../lib/session';
import type { Page, Pin } from '../lib/types';
import { Empty } from './bits';
import { Lock, Play } from './icons';

const ratio = (pin: Pin) => Math.min(Math.max(pin.height / pin.width, 0.5), 2.2);

function PinCard({ pin }: { pin: Pin }) {
  const { openSave } = useSession();
  const [preview, setPreview] = useState(false);
  const isVideo = pin.media_type === 'video';
  return (
    <article className="pin" onMouseEnter={() => isVideo && setPreview(true)} onMouseLeave={() => setPreview(false)}>
      <Link href={`/pin/${pin.id}`} className="pin-media" style={{ aspectRatio: `1 / ${ratio(pin)}`, background: pin.color }}>
        {(pin.thumb_path || !isVideo) && (
          <img src={mediaUrl(pin.thumb_path ?? pin.media_path)} alt={pin.alt_text || pin.title} loading="lazy" decoding="async" crossOrigin="anonymous" />
        )}
        {preview && <video src={mediaUrl(pin.media_path)} muted loop autoPlay playsInline aria-hidden="true" />}
        {isVideo && <span className="tag"><Play size={14} />Video</span>}
        {pin.is_private && <span className="tag"><Lock size={14} />Private</span>}
      </Link>
      <button className="button save" onClick={() => openSave(pin)} aria-label={`Save ${pin.title}`}>Save</button>
      <Link href={`/pin/${pin.id}`} className="pin-title" tabIndex={-1}>{pin.title}</Link>
      <Link href={`/u/${pin.creator.username}`} className="pin-by">{pin.creator.display_name}</Link>
    </article>
  );
}

export function PinGrid({ pins }: { pins: Pin[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const count = width < 640 ? 2 : Math.max(3, Math.floor((width + 20) / 256));
  const columns = useMemo(() => {
    const result = Array.from({ length: count }, () => ({ height: 0, pins: [] as Pin[] }));
    const w = width / count;
    for (const pin of pins) {
      const shortest = result.reduce((a, b) => (b.height < a.height - 1 ? b : a));
      shortest.pins.push(pin);
      shortest.height += w * ratio(pin) + 68;
    }
    return result;
  }, [pins, count, width]);
  return (
    <div className="grid" ref={ref}>
      {width > 0 && columns.map((column, i) => <div className="column" key={i}>{column.pins.map((pin) => <PinCard key={pin.id} pin={pin} />)}</div>)}
    </div>
  );
}

export function PinFeed({ feedKey, load, empty }: { feedKey: string; load: (cursor: string | null) => Promise<Page<Pin>>; empty: React.ReactNode }) {
  const { items, next, started, error, more } = useFeed(feedKey, load);
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !next || error) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) void more(); }, { rootMargin: '900px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, [next, more, error, items.length]);
  if (error && !items.length) return <Empty title="Pins didn’t load" action={{ label: 'Try again', onClick: () => void more() }}>{error}</Empty>;
  if (!started) return <p className="loading" role="status">Loading pins…</p>;
  if (!items.length) return <>{empty}</>;
  return (
    <>
      <PinGrid pins={items} />
      <div ref={sentinel} className="loading">
        {error ? <button className="button quiet" onClick={() => void more()}>Load more pins</button> : next && 'Loading more…'}
      </div>
    </>
  );
}
