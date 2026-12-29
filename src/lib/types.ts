export interface Person { id: string; username: string; display_name: string; avatar_path: string | null }
export interface Profile extends Person { bio: string; created_at: string }
export interface Pin {
  id: string; creator_id: string; title: string; description: string; link_url: string | null; alt_text: string;
  tags: string[]; media_type: 'image' | 'video'; media_path: string; thumb_path: string | null;
  width: number; height: number; color: string; is_private: boolean;
  like_count: number; save_count: number; comment_count: number; created_at: string; creator: Person;
}
export interface Cover { media_path: string; thumb_path: string | null; media_type: 'image' | 'video'; color: string }
export interface Board {
  id: string; owner_id: string; name: string; description: string; is_private: boolean; updated_at: string;
  covers: { pin: Cover | null }[]; total: { count: number }[];
}
export interface BoardDetail extends Omit<Board, 'covers' | 'total'> { owner: Person }
export interface Comment { id: string; body: string; created_at: string; author: Person }
export interface Notice {
  id: string; kind: 'like' | 'save' | 'comment' | 'follow'; created_at: string; read_at: string | null;
  actor: Person; pin: ({ id: string; title: string } & Cover) | null;
}
export interface Page<T> { items: T[]; next: string | null }
