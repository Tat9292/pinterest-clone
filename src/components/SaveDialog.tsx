import { useState } from 'react';
import * as api from '../lib/api';
import { useAsync } from '../lib/feed';
import { useSession } from '../lib/session';
import type { Pin } from '../lib/types';
import { BoardCover } from './BoardCard';
import { BoardForm } from './BoardForm';
import { Dialog, messageOf, Problem } from './bits';
import { Check, Lock } from './icons';

export function SaveDialog({ pin, onClose }: { pin: Pin; onClose: () => void }) {
  const { userId, say } = useSession();
  const boards = useAsync(`save:${userId}`, () => api.boardsOf(userId!));
  const holding = useAsync(`holding:${userId}:${pin.id}`, () => api.boardsHolding(userId!, pin.id));
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const held = holding.data ?? [];

  const toggle = async (id: string, name: string) => {
    setBusy(id);
    setProblem(null);
    try {
      if (held.includes(id)) {
        await api.unsavePin(id, pin.id);
        holding.set(held.filter((b) => b !== id));
        say(`Removed from ${name}`);
      } else {
        await api.savePin(id, pin.id);
        holding.set([...held, id]);
        say(`Saved to ${name}`);
      }
    } catch (e) { setProblem(messageOf(e)); }
    setBusy(null);
  };

  const loading = !boards.data || !holding.data;
  const showForm = creating || boards.data?.length === 0;
  return (
    <Dialog title="Save to a board" onClose={onClose}>
      <Problem message={problem ?? boards.error ?? holding.error} />
      {loading && !boards.error && !holding.error && <p className="muted">Loading your boards…</p>}
      {!loading && !showForm && (
        <>
          <ul className="board-list">
            {boards.data!.map((board) => {
              const saved = held.includes(board.id);
              return (
                <li key={board.id}>
                  <button onClick={() => void toggle(board.id, board.name)} disabled={busy === board.id} aria-pressed={saved}>
                    <BoardCover board={board} small />
                    <span className="grow">{board.name}</span>
                    {board.is_private && <Lock size={16} />}
                    <span className={saved ? 'mark on' : 'mark'}>{saved && <Check size={16} />}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <button className="button quiet" onClick={() => setCreating(true)}>New board</button>
        </>
      )}
      {!loading && showForm && (
        <BoardForm label="Create board and save" onSubmit={async (fields) => {
          const id = await api.createBoard(fields);
          await api.savePin(id, pin.id);
          say(`Saved to ${fields.name}`);
          onClose();
        }} />
      )}
    </Dialog>
  );
}
