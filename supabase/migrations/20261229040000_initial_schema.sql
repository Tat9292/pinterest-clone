-- Bower: profiles, pins, boards, saves, likes, comments, follows, notifications, storage.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ───────────── Tables ─────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 50),
  bio text not null default '' check (char_length(bio) <= 300),
  avatar_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.pins (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  description text not null default '' check (char_length(description) <= 800),
  link_url text check (link_url ~* '^https?://' and char_length(link_url) <= 2000),
  alt_text text not null default '' check (char_length(alt_text) <= 500),
  tags text[] not null default '{}' check (cardinality(tags) <= 10),
  media_type text not null check (media_type in ('image', 'video')),
  media_path text not null,
  thumb_path text,
  width integer not null check (width between 1 and 20000),
  height integer not null check (height between 1 and 20000),
  color text not null default '#dfe4fa' check (color ~ '^#[0-9a-f]{6}$'),
  is_private boolean not null default false,
  like_count integer not null default 0,
  save_count integer not null default 0,
  comment_count integer not null default 0,
  search tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Media must live in the creator's own storage folder.
  constraint pins_media_owned check (split_part(media_path, '/', 1) = creator_id::text),
  constraint pins_thumb_owned check (thumb_path is null or split_part(thumb_path, '/', 1) = creator_id::text)
);

create table public.boards (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  description text not null default '' check (char_length(description) <= 500),
  is_private boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.board_pins (
  board_id uuid not null references public.boards (id) on delete cascade,
  pin_id uuid not null references public.pins (id) on delete cascade,
  saved_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (board_id, pin_id)
);

create table public.likes (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  pin_id uuid not null references public.pins (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, pin_id)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  pin_id uuid not null references public.pins (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table public.follows (
  follower_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('like', 'save', 'comment', 'follow')),
  pin_id uuid references public.pins (id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

-- ───────────── Indexes ─────────────
create index pins_feed_idx on public.pins (created_at desc) where not is_private;
create index pins_creator_idx on public.pins (creator_id, created_at desc);
create index pins_tags_idx on public.pins using gin (tags);
create index pins_search_idx on public.pins using gin (search);
create unique index boards_owner_name_idx on public.boards (owner_id, lower(name));
create index board_pins_pin_idx on public.board_pins (pin_id);
create index board_pins_saver_idx on public.board_pins (saved_by);
create index board_pins_order_idx on public.board_pins (board_id, created_at desc);
create index likes_pin_idx on public.likes (pin_id);
create index comments_pin_idx on public.comments (pin_id, created_at);
create index comments_author_idx on public.comments (author_id);
create index follows_followee_idx on public.follows (followee_id);
create index notifications_recipient_idx on public.notifications (recipient_id, created_at desc);
create index notifications_actor_idx on public.notifications (actor_id);
create index notifications_pin_idx on public.notifications (pin_id);
-- Likes, saves and follows notify once per person, even if toggled repeatedly.
create unique index notifications_once_idx on public.notifications (recipient_id, actor_id, kind, pin_id)
  nulls not distinct where kind <> 'comment';

-- ───────────── Triggers ─────────────
create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create function private.prepare_pin() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.tags := coalesce((
    select array_agg(distinct t) from (
      select left(lower(btrim(x)), 30) as t from unnest(new.tags) as x
    ) s where t <> ''
  ), '{}');
  new.search :=
    setweight(to_tsvector('english', new.title), 'A') ||
    setweight(to_tsvector('english', array_to_string(new.tags, ' ')), 'B') ||
    setweight(to_tsvector('english', new.description || ' ' || new.alt_text), 'C');
  return new;
end $$;

create trigger profiles_touch before update on public.profiles for each row execute function private.touch_updated_at();
create trigger boards_touch before update on public.boards for each row execute function private.touch_updated_at();
create trigger pins_prepare before insert or update of title, description, alt_text, tags on public.pins
  for each row execute function private.prepare_pin();
create trigger pins_touch before update of title, description, alt_text, tags, link_url, is_private on public.pins
  for each row execute function private.touch_updated_at();

-- A profile for every new account.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  base text := left(regexp_replace(lower(coalesce(new.raw_user_meta_data ->> 'username', '')), '[^a-z0-9_]', '', 'g'), 24);
  candidate text;
  shown text := left(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 50);
begin
  if char_length(base) < 3 then base := 'member'; end if;
  candidate := base;
  if base = 'member' or exists (select 1 from public.profiles where username = candidate) then
    candidate := left(base, 15) || '_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  end if;
  insert into public.profiles (id, username, display_name)
  values (new.id, candidate, case when shown = '' then candidate else shown end);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.notify(p_recipient uuid, p_actor uuid, p_kind text, p_pin uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (recipient_id, actor_id, kind, pin_id)
  select p_recipient, p_actor, p_kind, p_pin where p_recipient <> p_actor
  on conflict do nothing;
$$;

create function private.on_like() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner uuid;
begin
  if tg_op = 'INSERT' then
    update public.pins set like_count = like_count + 1 where id = new.pin_id returning creator_id into owner;
    perform private.notify(owner, new.user_id, 'like', new.pin_id);
  else
    update public.pins set like_count = greatest(like_count - 1, 0) where id = old.pin_id;
  end if;
  return null;
end $$;
create trigger likes_after after insert or delete on public.likes for each row execute function private.on_like();

create function private.on_save() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner uuid;
begin
  if tg_op = 'INSERT' then
    update public.pins set save_count = save_count + 1
      where id = new.pin_id and creator_id <> new.saved_by returning creator_id into owner;
    -- Saves to a private board stay between the saver and themselves.
    if owner is not null and exists (select 1 from public.boards b where b.id = new.board_id and not b.is_private) then
      perform private.notify(owner, new.saved_by, 'save', new.pin_id);
    end if;
  else
    update public.pins set save_count = greatest(save_count - 1, 0)
      where id = old.pin_id and creator_id <> old.saved_by;
  end if;
  return null;
end $$;
create trigger board_pins_after after insert or delete on public.board_pins for each row execute function private.on_save();

create function private.on_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner uuid;
begin
  if tg_op = 'INSERT' then
    update public.pins set comment_count = comment_count + 1 where id = new.pin_id returning creator_id into owner;
    perform private.notify(owner, new.author_id, 'comment', new.pin_id);
  else
    update public.pins set comment_count = greatest(comment_count - 1, 0) where id = old.pin_id;
  end if;
  return null;
end $$;
create trigger comments_after after insert or delete on public.comments for each row execute function private.on_comment();

create function private.on_follow() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify(new.followee_id, new.follower_id, 'follow', null);
  return null;
end $$;
create trigger follows_after after insert on public.follows for each row execute function private.on_follow();

revoke all on all functions in schema private from public, anon, authenticated;

-- ───────────── Row level security ─────────────
alter table public.profiles enable row level security;
alter table public.pins enable row level security;
alter table public.boards enable row level security;
alter table public.board_pins enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.follows enable row level security;
alter table public.notifications enable row level security;

create policy "Profiles are public" on public.profiles for select using (true);
create policy "People edit their own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Public pins, or your own" on public.pins for select
  using (not is_private or creator_id = (select auth.uid()));
create policy "People create their own pins" on public.pins for insert to authenticated
  with check (creator_id = (select auth.uid()));
create policy "People edit their own pins" on public.pins for update to authenticated
  using (creator_id = (select auth.uid())) with check (creator_id = (select auth.uid()));
create policy "People delete their own pins" on public.pins for delete to authenticated
  using (creator_id = (select auth.uid()));

create policy "Public boards, or your own" on public.boards for select
  using (not is_private or owner_id = (select auth.uid()));
create policy "People create their own boards" on public.boards for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "People edit their own boards" on public.boards for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "People delete their own boards" on public.boards for delete to authenticated
  using (owner_id = (select auth.uid()));

-- The subqueries below run under the caller's own access to boards and pins.
create policy "Saves are visible with their board" on public.board_pins for select
  using (exists (select 1 from public.boards b where b.id = board_id));
create policy "People save to their own boards" on public.board_pins for insert to authenticated
  with check (
    saved_by = (select auth.uid())
    and exists (select 1 from public.boards b where b.id = board_id and b.owner_id = (select auth.uid()))
    and exists (select 1 from public.pins p where p.id = pin_id)
  );
create policy "People remove their own saves" on public.board_pins for delete to authenticated
  using (saved_by = (select auth.uid()));

create policy "People see their own likes" on public.likes for select to authenticated
  using (user_id = (select auth.uid()));
create policy "People like pins they can see" on public.likes for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.pins p where p.id = pin_id));
create policy "People remove their own likes" on public.likes for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "Comments are visible with their pin" on public.comments for select
  using (exists (select 1 from public.pins p where p.id = pin_id));
create policy "People comment on pins they can see" on public.comments for insert to authenticated
  with check (author_id = (select auth.uid()) and exists (select 1 from public.pins p where p.id = pin_id));
create policy "Authors and pin owners delete comments" on public.comments for delete to authenticated
  using (author_id = (select auth.uid())
    or exists (select 1 from public.pins p where p.id = pin_id and p.creator_id = (select auth.uid())));

create policy "Follows are public" on public.follows for select using (true);
create policy "People follow as themselves" on public.follows for insert to authenticated
  with check (follower_id = (select auth.uid()));
create policy "People unfollow as themselves" on public.follows for delete to authenticated
  using (follower_id = (select auth.uid()));

create policy "People read their own notifications" on public.notifications for select to authenticated
  using (recipient_id = (select auth.uid()));
create policy "People mark their own notifications read" on public.notifications for update to authenticated
  using (recipient_id = (select auth.uid())) with check (recipient_id = (select auth.uid()));
create policy "People clear their own notifications" on public.notifications for delete to authenticated
  using (recipient_id = (select auth.uid()));

-- ───────────── Grants (column level, so counters and ownership can't be forged) ─────────────
revoke all on public.profiles, public.pins, public.boards, public.board_pins, public.likes,
  public.comments, public.follows, public.notifications from anon, authenticated;

grant select on public.profiles, public.pins, public.boards, public.board_pins, public.comments, public.follows
  to anon, authenticated;
grant select on public.likes, public.notifications to authenticated;

grant update (username, display_name, bio, avatar_path) on public.profiles to authenticated;
grant insert (id, title, description, link_url, alt_text, tags, media_type, media_path, thumb_path, width, height, color, is_private)
  on public.pins to authenticated;
grant update (title, description, link_url, alt_text, tags, is_private) on public.pins to authenticated;
grant insert (name, description, is_private) on public.boards to authenticated;
grant update (name, description, is_private) on public.boards to authenticated;
grant insert (board_id, pin_id) on public.board_pins to authenticated;
grant insert (pin_id) on public.likes to authenticated;
grant insert (pin_id, body) on public.comments to authenticated;
grant insert (followee_id) on public.follows to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant delete on public.pins, public.boards, public.board_pins, public.likes, public.comments, public.follows,
  public.notifications to authenticated;

grant all on public.profiles, public.pins, public.boards, public.board_pins, public.likes,
  public.comments, public.follows, public.notifications to service_role;

-- ───────────── API functions (run with the caller's permissions) ─────────────
create function public.following_feed(before timestamptz default now(), page_size integer default 30)
returns setof public.pins language sql stable security invoker set search_path = '' as $$
  select p.* from public.pins p
  where not p.is_private and p.created_at < before
    and p.creator_id in (select f.followee_id from public.follows f where f.follower_id = auth.uid())
  order by p.created_at desc
  limit least(greatest(page_size, 1), 60);
$$;

create function public.search_pins(q text, page_offset integer default 0, page_size integer default 30)
returns setof public.pins language sql stable security invoker set search_path = '' as $$
  select p.* from public.pins p, websearch_to_tsquery('english', left(q, 200)) as query
  where not p.is_private
    and (p.search @@ query or lower(btrim(q)) = any (p.tags) or strpos(lower(p.title), lower(btrim(q))) > 0)
  order by ts_rank(p.search, query) desc, p.created_at desc, p.id
  limit least(greatest(page_size, 1), 60) offset greatest(page_offset, 0);
$$;

create function public.related_pins(target uuid, page_size integer default 24)
returns setof public.pins language sql stable security invoker set search_path = '' as $$
  select p.* from public.pins p join public.pins t on t.id = target
  where p.id <> t.id and not p.is_private and (p.tags && t.tags or p.creator_id = t.creator_id)
  order by cardinality(array(select unnest(p.tags) intersect select unnest(t.tags))) desc, p.created_at desc
  limit least(greatest(page_size, 1), 60);
$$;

revoke all on function public.following_feed(timestamptz, integer) from public, anon;
revoke all on function public.search_pins(text, integer, integer) from public;
revoke all on function public.related_pins(uuid, integer) from public;
grant execute on function public.following_feed(timestamptz, integer) to authenticated;
grant execute on function public.search_pins(text, integer, integer) to anon, authenticated;
grant execute on function public.related_pins(uuid, integer) to anon, authenticated;

-- ───────────── Storage ─────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('media', 'media', true, 52428800,
    array['image/jpeg','image/png','image/webp','image/gif','image/avif','video/mp4','video/webm','video/quicktime']),
  ('avatars', 'avatars', true, 2097152, array['image/jpeg','image/png','image/webp']);

-- Files are served by public URL; these rules cover uploading, listing and deleting.
create policy "People list their own files" on storage.objects for select to authenticated
  using (bucket_id in ('media', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "People upload to their own folder" on storage.objects for insert to authenticated
  with check (bucket_id in ('media', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "People delete their own files" on storage.objects for delete to authenticated
  using (bucket_id in ('media', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);
