import { useState, type FormEvent } from 'react';
import type { BoardFields } from '../lib/api';
import { messageOf, Problem } from './bits';

export function BoardForm({ initial, label, onSubmit }: { initial?: BoardFields; label: string; onSubmit: (fields: BoardFields) => Promise<void> }) {
  const [fields, setFields] = useState<BoardFields>(initial ?? { name: '', description: '', is_private: false });
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setProblem(null);
    try { await onSubmit({ ...fields, name: fields.name.trim(), description: fields.description.trim() }); } catch (err) { setProblem(messageOf(err)); setBusy(false); }
  };
  return (
    <form className="stack" onSubmit={submit}>
      <label>Name<input required maxLength={60} value={fields.name} onChange={(e) => setFields({ ...fields, name: e.target.value })} placeholder="Reading nooks" /></label>
      <label>Description (optional)<textarea rows={2} maxLength={500} value={fields.description} onChange={(e) => setFields({ ...fields, description: e.target.value })} /></label>
      <label className="check"><input type="checkbox" checked={fields.is_private} onChange={(e) => setFields({ ...fields, is_private: e.target.checked })} /><span>Keep this board private<small>Only you can open it.</small></span></label>
      <Problem message={problem} />
      <button className="button" disabled={busy || !fields.name.trim()}>{label}</button>
    </form>
  );
}
