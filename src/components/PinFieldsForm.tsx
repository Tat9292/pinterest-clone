import { useState } from 'react';
import type { PinFields } from '../lib/api';
import { Close } from './icons';

export const blankPin: PinFields = { title: '', description: '', link_url: null, alt_text: '', tags: [], is_private: false };

/** Adds https:// where it was left out. Throws when the text can't be a web address. */
export function cleanPin(fields: PinFields): PinFields {
  let link = fields.link_url?.trim() || null;
  if (link) {
    if (!/^[a-z][a-z0-9+.-]*:/i.test(link)) link = `https://${link}`;
    if (!/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(link)) throw new Error('That link doesn’t look like a web address. Try something like example.com/page.');
  }
  return { ...fields, title: fields.title.trim(), description: fields.description.trim(), alt_text: fields.alt_text.trim(), link_url: link };
}

export function PinFieldsForm({ value, onChange }: { value: PinFields; onChange: (next: PinFields) => void }) {
  const [tag, setTag] = useState('');
  const set = <K extends keyof PinFields>(key: K, next: PinFields[K]) => onChange({ ...value, [key]: next });
  const addTags = (text: string) => {
    const fresh = text.split(',').map((t) => t.replace(/^#/, '').trim().toLowerCase().slice(0, 30)).filter(Boolean);
    set('tags', [...new Set([...value.tags, ...fresh])].slice(0, 10));
    setTag('');
  };
  return (
    <>
      <label>Title<input required maxLength={100} value={value.title} onChange={(e) => set('title', e.target.value)} /></label>
      <label>Description (optional)<textarea rows={3} maxLength={800} value={value.description} onChange={(e) => set('description', e.target.value)} /></label>
      <label>Link (optional)<input inputMode="url" autoCapitalize="none" maxLength={1900} value={value.link_url ?? ''} onChange={(e) => set('link_url', e.target.value)} placeholder="Where it came from" /></label>
      <label>Topics (optional)
        <input value={tag} maxLength={60} disabled={value.tags.length >= 10} placeholder={value.tags.length >= 10 ? 'That’s all ten' : 'Type a topic and press Enter'}
          onChange={(e) => (e.target.value.includes(',') ? addTags(e.target.value) : setTag(e.target.value))}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTags(tag); } }} onBlur={() => tag && addTags(tag)} />
      </label>
      {value.tags.length > 0 && (
        <ul className="chips">{value.tags.map((t) => (
          <li key={t}><button type="button" onClick={() => set('tags', value.tags.filter((x) => x !== t))} aria-label={`Remove ${t}`}>{t}<Close size={14} /></button></li>
        ))}</ul>
      )}
      <label>Describe it for people who can’t see it (optional)<input maxLength={500} value={value.alt_text} onChange={(e) => set('alt_text', e.target.value)} /></label>
      <label className="check"><input type="checkbox" checked={value.is_private} onChange={(e) => set('is_private', e.target.checked)} /><span>Keep this pin private<small>It won’t appear in feeds, search or on your profile for anyone else.</small></span></label>
    </>
  );
}
