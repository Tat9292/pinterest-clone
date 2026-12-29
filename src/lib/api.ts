import { supabase, SUPABASE_URL } from './supabase';
import type { PreparedMedia } from './media';
import type { Board, BoardDetail, Comment, Notice, Page, Person, Pin, Profile } from './types';

const PAGE = 30;
const PERSON = 'id,username,display_name,avatar_path';
const PIN =
  'id,creator_id,title,description,link_url,alt_text,tags,media_type,media_path,thumb_path,width,height,color,' +
  `is_private,like_count,save_count,comment_count,created_at,creator:profiles!pins_creator_id_fkey(${PERSON})`;
const COVER = 'media_path,thumb_path,media_type,color';
const BOARD = `id,owner_id,name,description,is_private,updated_at,covers:board_pins(pin:pins(${COVER})),total:board_pins(count)`;

export class ApiError extends Error {
  constructor(message: string, readonly code?: string) { super(message); }
}

interface Result { data: unknown; error: { message: string; code?: string } | null; count?: number | null }

function unwrap<T>(result: Result): T {
  if (result.error) {
    const offline = /fetch|network|load failed/i.test(result.error.message);
    throw new ApiError(offline ? 'You appear to be offline. Check your connection and try again.' : result.error.message, result.error.code);
  }
  return result.data as T;
}

export const mediaUrl = (path: string) => `${SUPABASE_URL}/storage/v1/object/public/media/${path}`;
export const avatarUrl = (path: string) => `${SUPABASE_URL}/storage/v1/object/public/avatars/${path}`;

const byDate = (items: Pin[]): Page<Pin> => ({ items, next: items.length === PAGE ? items[items.length - 1].created_at : null });

// ── Pins ──
export async function latestPins(before: string | null): Promise<Page<Pin>> {
  let q = supabase.from('pins').select(PIN).eq('is_private', false).order('created_at', { ascending: false }).limit(PAGE);
  if (before) q = q.lt('created_at', before);
  return byDate(unwrap<Pin[]>(await q));
}

export async function followingPins(before: string | null): Promise<Page<Pin>> {
  const args = before ? { before, page_size: PAGE } : { page_size: PAGE };
  return byDate(unwrap<Pin[]>(await supabase.rpc('following_feed', args).select(PIN)));
}

export async function searchPins(q: string, offset: string | null): Promise<Page<Pin>> {
  const start = Number(offset ?? 0);
  const items = unwrap<Pin[]>(await supabase.rpc('search_pins', { q, page_offset: start, page_size: PAGE }).select(PIN));
  return { items, next: items.length === PAGE ? String(start + PAGE) : null };
}

export async function searchPeople(q: string): Promise<Person[]> {
  const term = q.replace(/[^\p{L}\p{N}_ ]/gu, '').trim();
  if (!term) return [];
  return unwrap<Person[]>(await supabase.from('profiles').select(PERSON).or(`username.ilike.*${term}*,display_name.ilike.*${term}*`).limit(8));
}

export const relatedPins = async (id: string) =>
  unwrap<Pin[]>(await supabase.rpc('related_pins', { target: id, page_size: 24 }).select(PIN));

export const getPin = async (id: string) => unwrap<Pin | null>(await supabase.from('pins').select(PIN).eq('id', id).maybeSingle());

export async function pinsBy(creator: string, before: string | null): Promise<Page<Pin>> {
  let q = supabase.from('pins').select(PIN).eq('creator_id', creator).order('created_at', { ascending: false }).limit(PAGE);
  if (before) q = q.lt('created_at', before);
  return byDate(unwrap<Pin[]>(await q));
}

export async function pinsOn(board: string, before: string | null): Promise<Page<Pin>> {
  let q = supabase.from('board_pins').select(`created_at,pin:pins(${PIN})`).eq('board_id', board).order('created_at', { ascending: false }).limit(PAGE);
  if (before) q = q.lt('created_at', before);
  const rows = unwrap<{ created_at: string; pin: Pin | null }[]>(await q);
  return { items: rows.flatMap((r) => (r.pin ? [r.pin] : [])), next: rows.length === PAGE ? rows[rows.length - 1].created_at : null };
}

export interface PinFields { title: string; description: string; link_url: string | null; alt_text: string; tags: string[]; is_private: boolean }

const FILE_EXT: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif',
  'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov',
};

async function upload(bucket: string, path: string, blob: Blob) {
  unwrap(await supabase.storage.from(bucket).upload(path, blob, { contentType: blob.type, cacheControl: '31536000' }));
  return path;
}

export async function createPin(userId: string, media: PreparedMedia, fields: PinFields, boardId: string | null): Promise<string> {
  const id = crypto.randomUUID();
  const base = `${userId}/${id}`;
  const paths: string[] = [];
  try {
    const media_path = await upload('media', `${base}.${FILE_EXT[media.file.type]}`, media.file);
    paths.push(media_path);
    let thumb_path: string | null = null;
    if (media.thumb) {
      thumb_path = await upload('media', `${base}-thumb.${FILE_EXT[media.thumb.type]}`, media.thumb);
      paths.push(thumb_path);
    }
    unwrap(await supabase.from('pins').insert({
      id, ...fields, media_type: media.type, media_path, thumb_path, width: media.width, height: media.height, color: media.color,
    }));
  } catch (error) {
    if (paths.length) await supabase.storage.from('media').remove(paths);
    throw error;
  }
  if (boardId) await savePin(boardId, id);
  return id;
}

export const updatePin = async (id: string, fields: PinFields) => unwrap(await supabase.from('pins').update(fields).eq('id', id));

export async function deletePin(pin: Pin) {
  unwrap(await supabase.from('pins').delete().eq('id', pin.id));
  await supabase.storage.from('media').remove([pin.media_path, ...(pin.thumb_path ? [pin.thumb_path] : [])]);
}

// ── Likes and comments ──
export const isLiked = async (pinId: string) =>
  unwrap<unknown[]>(await supabase.from('likes').select('pin_id').eq('pin_id', pinId).limit(1)).length > 0;
export const like = async (pinId: string) => unwrap(await supabase.from('likes').insert({ pin_id: pinId }));
export const unlike = async (userId: string, pinId: string) =>
  unwrap(await supabase.from('likes').delete().eq('user_id', userId).eq('pin_id', pinId));

const COMMENT = `id,body,created_at,author:profiles!comments_author_id_fkey(${PERSON})`;
export const listComments = async (pinId: string) =>
  unwrap<Comment[]>(await supabase.from('comments').select(COMMENT).eq('pin_id', pinId).order('created_at').limit(200));
export const addComment = async (pinId: string, body: string) =>
  unwrap<Comment>(await supabase.from('comments').insert({ pin_id: pinId, body }).select(COMMENT).single());
export const deleteComment = async (id: string) => unwrap(await supabase.from('comments').delete().eq('id', id));

// ── Boards ──
export const boardsOf = async (ownerId: string) =>
  unwrap<Board[]>(await supabase.from('boards').select(BOARD).eq('owner_id', ownerId)
    .order('updated_at', { ascending: false })
    .order('created_at', { referencedTable: 'covers', ascending: false }).limit(3, { referencedTable: 'covers' }));
export const getBoard = async (id: string) =>
  unwrap<BoardDetail | null>(await supabase.from('boards')
    .select(`id,owner_id,name,description,is_private,updated_at,owner:profiles!boards_owner_id_fkey(${PERSON})`).eq('id', id).maybeSingle());

export interface BoardFields { name: string; description: string; is_private: boolean }
function boardNameTaken(error: unknown): never {
  if (error instanceof ApiError && error.code === '23505') throw new ApiError('You already have a board with that name. Choose another.');
  throw error;
}
export const createBoard = async (fields: BoardFields) => {
  try { return unwrap<{ id: string }>(await supabase.from('boards').insert(fields).select('id').single()).id; } catch (e) { return boardNameTaken(e); }
};
export const updateBoard = async (id: string, fields: BoardFields) => {
  try { unwrap(await supabase.from('boards').update(fields).eq('id', id)); } catch (e) { boardNameTaken(e); }
};
export const deleteBoard = async (id: string) => unwrap(await supabase.from('boards').delete().eq('id', id));

export const boardsHolding = async (userId: string, pinId: string) =>
  unwrap<{ board_id: string }[]>(await supabase.from('board_pins').select('board_id').eq('pin_id', pinId).eq('saved_by', userId)).map((r) => r.board_id);
export const savePin = async (boardId: string, pinId: string) => unwrap(await supabase.from('board_pins').insert({ board_id: boardId, pin_id: pinId }));
export const unsavePin = async (boardId: string, pinId: string) =>
  unwrap(await supabase.from('board_pins').delete().eq('board_id', boardId).eq('pin_id', pinId));

// ── People ──
const PROFILE = `${PERSON},bio,created_at`;
export const profileById = async (id: string) => unwrap<Profile | null>(await supabase.from('profiles').select(PROFILE).eq('id', id).maybeSingle());
export const profileByName = async (name: string) =>
  unwrap<Profile | null>(await supabase.from('profiles').select(PROFILE).eq('username', name).maybeSingle());
export const usernameFree = async (name: string) =>
  unwrap<unknown[]>(await supabase.from('profiles').select('id').eq('username', name).limit(1)).length === 0;

export async function followStats(profileId: string, viewerId: string | null) {
  const table = () => supabase.from('follows');
  const [followers, following, mine] = await Promise.all([
    table().select('*', { count: 'exact', head: true }).eq('followee_id', profileId),
    table().select('*', { count: 'exact', head: true }).eq('follower_id', profileId),
    viewerId ? table().select('followee_id').eq('follower_id', viewerId).eq('followee_id', profileId) : null,
  ]);
  return { followers: followers.count ?? 0, following: following.count ?? 0, isFollowing: Boolean(mine?.data?.length) };
}
export const follow = async (id: string) => unwrap(await supabase.from('follows').insert({ followee_id: id }));
export const unfollow = async (me: string, id: string) =>
  unwrap(await supabase.from('follows').delete().eq('follower_id', me).eq('followee_id', id));

export async function updateProfile(id: string, fields: Partial<Pick<Profile, 'username' | 'display_name' | 'bio' | 'avatar_path'>>) {
  try { unwrap(await supabase.from('profiles').update(fields).eq('id', id)); } catch (e) {
    if (e instanceof ApiError && e.code === '23505') throw new ApiError('That username is taken. Choose another.');
    throw e;
  }
}
export async function replaceAvatar(userId: string, blob: Blob, previous: string | null) {
  const path = await upload('avatars', `${userId}/${crypto.randomUUID()}.${FILE_EXT[blob.type]}`, blob);
  await updateProfile(userId, { avatar_path: path });
  if (previous) await supabase.storage.from('avatars').remove([previous]);
  return path;
}

// ── Notifications ──
export const listNotices = async () =>
  unwrap<Notice[]>(await supabase.from('notifications')
    .select(`id,kind,created_at,read_at,actor:profiles!notifications_actor_id_fkey(${PERSON}),pin:pins(id,title,${COVER})`)
    .order('created_at', { ascending: false }).limit(60));
export async function unreadCount() {
  const { count } = await supabase.from('notifications').select('*', { count: 'exact', head: true }).is('read_at', null);
  return count ?? 0;
}
export const markAllRead = async () =>
  unwrap(await supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null));

// ── Accounts ──
export async function currentUserId() {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}
export function onUserChange(callback: (id: string | null) => void) {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => callback(session?.user.id ?? null));
  return () => data.subscription.unsubscribe();
}
/** Returns true when the account still needs its email address confirmed. */
export async function signUp(email: string, password: string, username: string, display_name: string) {
  const { data, error } = await supabase.auth.signUp({
    email, password, options: { data: { username, display_name }, emailRedirectTo: location.origin },
  });
  if (error) throw new ApiError(error.message);
  return !data.session;
}
export async function signIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new ApiError(error.message === 'Invalid login credentials' ? 'That email and password don’t match an account.' : error.message);
}
export const signOut = () => supabase.auth.signOut();
export async function sendReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/reset` });
  if (error) throw new ApiError(error.message);
}
export async function setPassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw new ApiError(error.message);
}
