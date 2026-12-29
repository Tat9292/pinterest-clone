import { mediaUrl } from '../lib/api';
import { Link } from '../lib/router';
import type { Board } from '../lib/types';
import { plural } from './bits';
import { Lock } from './icons';

export function BoardCover({ board, small = false }: { board: Board; small?: boolean }) {
  const covers = board.covers.flatMap((c) => (c.pin ? [c.pin] : [])).slice(0, small ? 1 : 3);
  return (
    <span className={small ? 'cover small' : 'cover'}>
      {Array.from({ length: small ? 1 : 3 }, (_, i) => {
        const pin = covers[i];
        const src = pin && (pin.thumb_path ?? (pin.media_type === 'image' ? pin.media_path : null));
        return <span key={i} style={{ background: pin?.color }}>{src && <img src={mediaUrl(src)} alt="" loading="lazy" crossOrigin="anonymous" />}</span>;
      })}
    </span>
  );
}

export const BoardCard = ({ board }: { board: Board }) => (
  <Link className="board-card" href={`/board/${board.id}`}>
    <BoardCover board={board} />
    <strong>{board.is_private && <Lock size={16} />}{board.name}</strong>
    <span className="muted">{board.is_private ? 'Private, ' : ''}{plural(board.total[0]?.count ?? 0, 'pin')}</span>
  </Link>
);
