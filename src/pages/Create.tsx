import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { messageOf, Problem, useTitle } from '../components/bits';
import { blankPin, cleanPin, PinFieldsForm } from '../components/PinFieldsForm';
import * as api from '../lib/api';
import { clearFeeds, useAsync } from '../lib/feed';
import { ACCEPT, prepareMedia, type PreparedMedia } from '../lib/media';
import { navigate, useLocation } from '../lib/router';
import { useSession } from '../lib/session';

export function CreatePage() {
  useTitle('Create a pin');
  const { userId, say } = useSession();
  const { query } = useLocation();
  const boards = useAsync(`boards:${userId}`, () => api.boardsOf(userId!));
  const [fields, setFields] = useState(blankPin);
  const [board, setBoard] = useState(query.get('board') ?? '');
  const [media, setMedia] = useState<PreparedMedia | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [stage, setStage] = useState<'idle' | 'reading' | 'uploading'>('idle');
  const [problem, setProblem] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!media) return setPreview(null);
    const url = URL.createObjectURL(media.file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [media]);

  // A pin that starts on a private board starts private.
  const boardList = boards.data;
  useEffect(() => {
    if (boardList?.find((b) => b.id === board)?.is_private) setFields((f) => ({ ...f, is_private: true }));
  }, [board, boardList]);

  const choose = async (file: File | undefined) => {
    if (!file) return;
    setProblem(null);
    setStage('reading');
    try { setMedia(await prepareMedia(file)); } catch (e) { setProblem(messageOf(e)); }
    setStage('idle');
  };
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])][0];
      if (file) { e.preventDefault(); void choose(file); }
    };
    addEventListener('paste', paste);
    return () => removeEventListener('paste', paste);
  }, []);
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); void choose(e.dataTransfer.files[0]); };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!media) return setProblem('Choose a picture or a video first.');
    setProblem(null);
    try {
      const clean = cleanPin(fields);
      setStage('uploading');
      const id = await api.createPin(userId!, media, clean, board || null);
      clearFeeds();
      say('Pin published');
      navigate(`/pin/${id}`, { replace: true });
    } catch (err) { setProblem(messageOf(err)); setStage('idle'); }
  };

  return (
    <form className="create" onSubmit={submit}>
      <div className={over ? 'drop over' : 'drop'} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
        <input ref={input} type="file" accept={ACCEPT} hidden onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ''; }} />
        {preview && media ? (
          <>
            {media.type === 'video' ? <video src={preview} controls muted playsInline /> : <img src={preview} alt="Your upload" />}
            <button type="button" className="button quiet" onClick={() => input.current?.click()}>Choose a different file</button>
          </>
        ) : (
          <div className="drop-empty">
            <p><strong>{stage === 'reading' ? 'Reading your file…' : 'Drop a picture or video here'}</strong></p>
            <p className="muted">You can also paste an image. Videos can be up to 50 MB.</p>
            <button type="button" className="button" disabled={stage === 'reading'} onClick={() => input.current?.click()}>Choose a file</button>
          </div>
        )}
      </div>
      <div className="stack">
        <h1>Create a pin</h1>
        <PinFieldsForm value={fields} onChange={setFields} />
        <label>Board (optional)
          <select value={board} onChange={(e) => setBoard(e.target.value)}>
            <option value="">Don’t add to a board</option>
            {boardList?.map((b) => <option key={b.id} value={b.id}>{b.name}{b.is_private ? ' (private)' : ''}</option>)}
          </select>
        </label>
        <Problem message={problem} />
        <button className="button big" disabled={stage !== 'idle' || !media || !fields.title.trim()}>{stage === 'uploading' ? 'Uploading…' : 'Publish'}</button>
      </div>
    </form>
  );
}
