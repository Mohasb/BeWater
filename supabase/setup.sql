-- =====================================================================
-- BE WATER · base de datos completa (Supabase → SQL Editor → Run)
--
-- Crea tablas, seguridad (RLS), contadores, notificaciones, funciones de
-- administración, analíticas y el almacenamiento de fotos.
-- Se puede ejecutar varias veces sin problema (idempotente).
--
-- Después:
--   1) supabase/seed.sql   → spots y artículos iniciales
--   2) supabase/cron.sql   → avisos de olas push cada hora (cuando despliegues la función "push")
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 0) Administradores, bloqueos y ajustes internos
-- ---------------------------------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security; -- sin políticas: solo se gestiona desde el SQL Editor

create table if not exists public.blocked (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  reason     text,
  created_at timestamptz not null default now()
);
alter table public.blocked enable row level security;

-- Claves internas (URL de la función push y secreto del cron). Nadie las puede leer desde la web.
create table if not exists public.app_config (
  key   text primary key,
  value text not null
);
alter table public.app_config enable row level security;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;

create or replace function public.is_blocked(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from blocked where user_id = p_user);
$$;

-- Marca de "operación interna" (triggers de contadores) para saltarse las protecciones
create or replace function public.bw_internal()
returns boolean language sql stable as $$
  select coalesce(current_setting('bw.internal', true), '') = '1';
$$;

grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_blocked(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 1) Perfiles (públicos) y ajustes privados
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  username   text not null unique check (username ~ '^[a-z0-9_.]{3,20}$'),
  name       text not null default '' check (char_length(name) <= 60),
  avatar     text not null default '🌊',
  avatar_url text,
  bio        text not null default '' check (char_length(bio) <= 400),
  sports     text[] not null default '{}',
  level      text not null default '',
  location   text not null default '' check (char_length(location) <= 80),
  instagram  text not null default '' check (char_length(instagram) <= 60),
  website    text not null default '' check (char_length(website) <= 200),
  verified   boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create table if not exists public.user_prefs (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  prefs      jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.user_prefs enable row level security;

-- El perfil se crea solo al registrarse (con los datos del formulario)
create or replace function public.bw_handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  u text := lower(coalesce(new.raw_user_meta_data ->> 'username', ''));
begin
  if u !~ '^[a-z0-9_.]{3,20}$' or exists (select 1 from profiles where username = u) then
    u := 'user' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;
  insert into profiles (id, username, name, avatar, sports)
  values (
    new.id, u,
    left(coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), u), 60),
    left(coalesce(nullif(new.raw_user_meta_data ->> 'avatar', ''), '🌊'), 16),
    coalesce(array(select jsonb_array_elements_text(new.raw_user_meta_data -> 'sports')), '{}')
  ) on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists bw_on_auth_user_created on auth.users;
create trigger bw_on_auth_user_created after insert on auth.users
  for each row execute function public.bw_handle_new_user();

-- Nadie (salvo el admin) puede cambiarse el usuario ni darse el "verificado"
create or replace function public.bw_protect_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then
    new.username := old.username;
    new.verified := old.verified;
    new.created_at := old.created_at;
  end if;
  return new;
end $$;
drop trigger if exists bw_protect_profile on public.profiles;
create trigger bw_protect_profile before update on public.profiles
  for each row execute function public.bw_protect_profile();

drop policy if exists "profiles_read" on public.profiles;
drop policy if exists "profiles_insert" on public.profiles;
drop policy if exists "profiles_update" on public.profiles;
create policy "profiles_read" on public.profiles for select to anon, authenticated
  using (not public.is_blocked(id) or id = auth.uid() or public.is_admin());
create policy "profiles_insert" on public.profiles for insert to authenticated
  with check (id = auth.uid());
create policy "profiles_update" on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

drop policy if exists "prefs_own" on public.user_prefs;
create policy "prefs_own" on public.user_prefs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- 2) Spots
-- ---------------------------------------------------------------------
create table if not exists public.spots (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 80),
  lat         double precision not null check (lat between -90 and 90),
  lng         double precision not null check (lng between -180 and 180),
  sports      text[] not null default '{}',
  orientation int check (orientation between 0 and 359),
  description text not null default '' check (char_length(description) <= 1000),
  difficulty  text not null default 'todos' check (difficulty in ('todos', 'intermedio', 'avanzado')),
  region      text not null default '',
  photo_url   text,
  created_by  uuid references auth.users (id) on delete set null,
  approved    boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists spots_approved_idx on public.spots (approved);
alter table public.spots enable row level security;

drop policy if exists "spots_read" on public.spots;
drop policy if exists "spots_insert" on public.spots;
drop policy if exists "spots_admin" on public.spots;
drop policy if exists "spots_admin_delete" on public.spots;
create policy "spots_read" on public.spots for select to anon, authenticated
  using (approved or created_by = auth.uid() or public.is_admin());
-- Cualquiera puede PROPONER un spot (queda pendiente); el admin los crea ya aprobados
create policy "spots_insert" on public.spots for insert to authenticated
  with check ((created_by = auth.uid() and not approved and not public.is_blocked(auth.uid())) or public.is_admin());
create policy "spots_admin" on public.spots for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "spots_admin_delete" on public.spots for delete to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------
-- 3) Seguidores
-- ---------------------------------------------------------------------
create table if not exists public.follows (
  follower_id  uuid not null references auth.users (id) on delete cascade,
  following_id uuid not null references auth.users (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create index if not exists follows_following_idx on public.follows (following_id);
alter table public.follows enable row level security;
drop policy if exists "follows_read" on public.follows;
drop policy if exists "follows_insert" on public.follows;
drop policy if exists "follows_delete" on public.follows;
create policy "follows_read" on public.follows for select to anon, authenticated using (true);
create policy "follows_insert" on public.follows for insert to authenticated
  with check (follower_id = auth.uid() and not public.is_blocked(auth.uid()));
create policy "follows_delete" on public.follows for delete to authenticated
  using (follower_id = auth.uid() or public.is_admin());

create or replace function public.follows_me(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from follows where follower_id = auth.uid() and following_id = p_user);
$$;

-- ---------------------------------------------------------------------
-- 4) Sesiones (diario de agua: lo que aprende la app)
-- ---------------------------------------------------------------------
create table if not exists public.sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  sport       text not null,
  spot_id     uuid references public.spots (id) on delete set null,
  spot_name   text not null default '',
  lat         double precision,
  lng         double precision,
  orientation int,
  date        date not null,
  start_time  text not null default '',
  end_time    text not null default '',
  rating      int not null default 3 check (rating between 1 and 5),
  crowd       text not null default '',
  board       text not null default '',
  notes       text not null default '' check (char_length(notes) <= 3000),
  cond        jsonb not null default '{}'::jsonb,
  cond_auto   boolean not null default true,
  photos      text[] not null default '{}',
  video_url   text,
  visibility  text not null default 'public' check (visibility in ('public', 'followers', 'private')),
  created_at  timestamptz not null default now()
);
create index if not exists sessions_user_idx on public.sessions (user_id, date desc);
create index if not exists sessions_spot_idx on public.sessions (spot_id, date desc);
alter table public.sessions enable row level security;
drop policy if exists "sessions_read" on public.sessions;
drop policy if exists "sessions_write" on public.sessions;
drop policy if exists "sessions_update" on public.sessions;
drop policy if exists "sessions_delete" on public.sessions;
create policy "sessions_read" on public.sessions for select to anon, authenticated
  using (
    user_id = auth.uid() or public.is_admin()
    or (not public.is_blocked(user_id) and (visibility = 'public' or (visibility = 'followers' and public.follows_me(user_id))))
  );
create policy "sessions_write" on public.sessions for insert to authenticated
  with check (user_id = auth.uid() and not public.is_blocked(auth.uid()));
create policy "sessions_update" on public.sessions for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "sessions_delete" on public.sessions for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------
-- 5) Publicaciones, me gusta, guardados y comentarios
-- ---------------------------------------------------------------------
create table if not exists public.posts (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  sport          text,
  kind           text not null default 'texto' check (kind in ('foto', 'video', 'texto', 'sesion', 'pregunta')),
  text           text not null default '' check (char_length(text) <= 2000),
  photos         text[] not null default '{}' check (cardinality(photos) <= 8),
  video_url      text check (video_url is null or video_url ~* '^https://'),
  spot_id        uuid references public.spots (id) on delete set null,
  spot_name      text,
  session_id     uuid references public.sessions (id) on delete set null,
  likes_count    int not null default 0,
  comments_count int not null default 0,
  hidden         boolean not null default false,
  pinned         boolean not null default false,
  created_at     timestamptz not null default now()
);
create index if not exists posts_created_idx on public.posts (created_at desc);
create index if not exists posts_user_idx on public.posts (user_id, created_at desc);
create index if not exists posts_spot_idx on public.posts (spot_id, created_at desc);
create index if not exists posts_sport_idx on public.posts (sport, created_at desc);
alter table public.posts enable row level security;

-- Moderación: solo el admin fija/oculta; los contadores los llevan los triggers
create or replace function public.bw_protect_post()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if bw_internal() or is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    new.pinned := false; new.hidden := false; new.likes_count := 0; new.comments_count := 0; new.created_at := now();
  else
    new.pinned := old.pinned; new.hidden := old.hidden; new.likes_count := old.likes_count;
    new.comments_count := old.comments_count; new.user_id := old.user_id; new.created_at := old.created_at;
  end if;
  return new;
end $$;
drop trigger if exists bw_protect_post on public.posts;
create trigger bw_protect_post before insert or update on public.posts
  for each row execute function public.bw_protect_post();

drop policy if exists "posts_read" on public.posts;
drop policy if exists "posts_insert" on public.posts;
drop policy if exists "posts_update" on public.posts;
drop policy if exists "posts_delete" on public.posts;
create policy "posts_read" on public.posts for select to anon, authenticated
  using (user_id = auth.uid() or public.is_admin() or (not hidden and not public.is_blocked(user_id)));
create policy "posts_insert" on public.posts for insert to authenticated
  with check (user_id = auth.uid() and not public.is_blocked(auth.uid()));
create policy "posts_update" on public.posts for update to authenticated
  using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
create policy "posts_delete" on public.posts for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

create table if not exists public.likes (
  post_id    uuid not null references public.posts (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists likes_user_idx on public.likes (user_id);
alter table public.likes enable row level security;
drop policy if exists "likes_read" on public.likes;
drop policy if exists "likes_insert" on public.likes;
drop policy if exists "likes_delete" on public.likes;
create policy "likes_read" on public.likes for select to anon, authenticated using (true);
create policy "likes_insert" on public.likes for insert to authenticated
  with check (user_id = auth.uid() and not public.is_blocked(auth.uid()));
create policy "likes_delete" on public.likes for delete to authenticated using (user_id = auth.uid());

create table if not exists public.saves (
  post_id    uuid not null references public.posts (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.saves enable row level security;
drop policy if exists "saves_own" on public.saves;
create policy "saves_own" on public.saves for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  text       text not null check (char_length(text) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists comments_post_idx on public.comments (post_id, created_at);
alter table public.comments enable row level security;
drop policy if exists "comments_read" on public.comments;
drop policy if exists "comments_insert" on public.comments;
drop policy if exists "comments_delete" on public.comments;
create policy "comments_read" on public.comments for select to anon, authenticated
  using (not public.is_blocked(user_id) or user_id = auth.uid() or public.is_admin());
create policy "comments_insert" on public.comments for insert to authenticated
  with check (user_id = auth.uid() and not public.is_blocked(auth.uid())
              and exists (select 1 from public.posts p where p.id = post_id and not p.hidden));
-- Borra: el autor del comentario, el autor de la publicación o el admin
create policy "comments_delete" on public.comments for delete to authenticated
  using (user_id = auth.uid() or public.is_admin()
         or exists (select 1 from public.posts p where p.id = post_id and p.user_id = auth.uid()));

-- ---------------------------------------------------------------------
-- 6) Notificaciones y mensajes privados
-- ---------------------------------------------------------------------
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  actor_id   uuid references auth.users (id) on delete cascade,
  type       text not null check (type in ('like', 'comment', 'follow', 'message', 'alert', 'event', 'system')),
  post_id    uuid references public.posts (id) on delete cascade,
  text       text not null default '',
  link       text,
  read       boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
revoke update on public.notifications from authenticated;
grant update (read) on public.notifications to authenticated; -- solo se puede marcar como leída
drop policy if exists "notif_read" on public.notifications;
drop policy if exists "notif_update" on public.notifications;
drop policy if exists "notif_delete" on public.notifications;
create policy "notif_read" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "notif_update" on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notif_delete" on public.notifications for delete to authenticated using (user_id = auth.uid());
-- (no hay política de INSERT: las crean los triggers y funciones del servidor)

create table if not exists public.messages (
  id         uuid primary key default gen_random_uuid(),
  from_id    uuid not null references auth.users (id) on delete cascade,
  to_id      uuid not null references auth.users (id) on delete cascade,
  text       text not null check (char_length(text) between 1 and 2000),
  read       boolean not null default false,
  created_at timestamptz not null default now(),
  check (from_id <> to_id)
);
create index if not exists messages_to_idx on public.messages (to_id, created_at desc);
create index if not exists messages_from_idx on public.messages (from_id, created_at desc);
alter table public.messages enable row level security;
revoke update on public.messages from authenticated;
grant update (read) on public.messages to authenticated;
drop policy if exists "msg_read" on public.messages;
drop policy if exists "msg_insert" on public.messages;
drop policy if exists "msg_update" on public.messages;
drop policy if exists "msg_delete" on public.messages;
create policy "msg_read" on public.messages for select to authenticated using (from_id = auth.uid() or to_id = auth.uid());
create policy "msg_insert" on public.messages for insert to authenticated
  with check (from_id = auth.uid() and not public.is_blocked(auth.uid()) and not public.is_blocked(to_id));
create policy "msg_update" on public.messages for update to authenticated using (to_id = auth.uid()) with check (to_id = auth.uid());
create policy "msg_delete" on public.messages for delete to authenticated using (from_id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------
-- 7) Denuncias
-- ---------------------------------------------------------------------
create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment', 'user', 'spot', 'event')),
  target_id   text not null,
  reason      text not null check (char_length(reason) between 1 and 500),
  status      text not null default 'abierta' check (status in ('abierta', 'resuelta', 'descartada')),
  created_at  timestamptz not null default now()
);
alter table public.reports enable row level security;
drop policy if exists "reports_insert" on public.reports;
drop policy if exists "reports_read" on public.reports;
drop policy if exists "reports_admin" on public.reports;
drop policy if exists "reports_admin_delete" on public.reports;
create policy "reports_insert" on public.reports for insert to authenticated
  with check (reporter_id = auth.uid() and status = 'abierta');
create policy "reports_read" on public.reports for select to authenticated using (reporter_id = auth.uid() or public.is_admin());
create policy "reports_admin" on public.reports for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "reports_admin_delete" on public.reports for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------
-- 8) Artículos (los escribe el admin)
-- ---------------------------------------------------------------------
create table if not exists public.articles (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9-]{2,80}$'),
  title      text not null check (char_length(title) between 2 and 160),
  subtitle   text not null default '',
  sport      text not null default 'general',
  tags       text[] not null default '{}',
  cover_url  text,
  body       text not null default '',
  read_min   int not null default 3,
  published  boolean not null default false,
  featured   boolean not null default false,
  builtin    boolean not null default false,
  author_id  uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.articles enable row level security;
drop policy if exists "articles_read" on public.articles;
drop policy if exists "articles_admin" on public.articles;
create policy "articles_read" on public.articles for select to anon, authenticated using (published or public.is_admin());
create policy "articles_admin" on public.articles for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 9) Quedadas
-- ---------------------------------------------------------------------
create table if not exists public.events (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  title       text not null check (char_length(title) between 3 and 100),
  sport       text not null,
  description text not null default '' check (char_length(description) <= 1500),
  spot_id     uuid references public.spots (id) on delete set null,
  spot_name   text not null default '',
  lat         double precision,
  lng         double precision,
  starts_at   timestamptz not null,
  max_people  int check (max_people is null or max_people between 2 and 500),
  created_at  timestamptz not null default now()
);
create index if not exists events_starts_idx on public.events (starts_at);
alter table public.events enable row level security;
drop policy if exists "events_read" on public.events;
drop policy if exists "events_insert" on public.events;
drop policy if exists "events_update" on public.events;
drop policy if exists "events_delete" on public.events;
create policy "events_read" on public.events for select to anon, authenticated using (not public.is_blocked(user_id) or public.is_admin());
create policy "events_insert" on public.events for insert to authenticated
  with check (user_id = auth.uid() and not public.is_blocked(auth.uid()));
create policy "events_update" on public.events for update to authenticated
  using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
create policy "events_delete" on public.events for delete to authenticated using (user_id = auth.uid() or public.is_admin());

create table if not exists public.event_attendees (
  event_id   uuid not null references public.events (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
alter table public.event_attendees enable row level security;
drop policy if exists "att_read" on public.event_attendees;
drop policy if exists "att_insert" on public.event_attendees;
drop policy if exists "att_delete" on public.event_attendees;
create policy "att_read" on public.event_attendees for select to anon, authenticated using (true);
create policy "att_insert" on public.event_attendees for insert to authenticated
  with check (user_id = auth.uid() and not public.is_blocked(auth.uid()));
create policy "att_delete" on public.event_attendees for delete to authenticated using (user_id = auth.uid() or public.is_admin());

-- Plazas limitadas
create or replace function public.bw_check_event_capacity()
returns trigger language plpgsql security definer set search_path = public as $$
declare m int; n int;
begin
  select max_people into m from events where id = new.event_id;
  if m is not null then
    select count(*) into n from event_attendees where event_id = new.event_id;
    if n >= m then raise exception 'La quedada está completa'; end if;
  end if;
  return new;
end $$;
drop trigger if exists bw_event_capacity on public.event_attendees;
create trigger bw_event_capacity before insert on public.event_attendees
  for each row execute function public.bw_check_event_capacity();

-- ---------------------------------------------------------------------
-- 10) Avisos de olas y suscripciones push
-- ---------------------------------------------------------------------
create table if not exists public.alerts (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  sport            text not null,
  spot_id          uuid references public.spots (id) on delete set null,
  spot_name        text not null,
  lat              double precision not null,
  lng              double precision not null,
  orientation      int,
  mode             text not null default 'auto' check (mode in ('auto', 'manual')),
  min_score        int not null default 65 check (min_score between 0 and 100),
  days_ahead       int not null default 1 check (days_ahead between 0 and 6),
  learned          jsonb,
  active           boolean not null default true,
  last_notified_at timestamptz,
  last_window      text,
  created_at       timestamptz not null default now()
);
create index if not exists alerts_user_idx on public.alerts (user_id);
alter table public.alerts enable row level security;
drop policy if exists "alerts_own" on public.alerts;
create policy "alerts_own" on public.alerts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.push_subscriptions (
  endpoint   text primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  p256dh     text not null,
  auth       text not null,
  app_url    text,
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists push_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
drop policy if exists "push_own" on public.push_subscriptions;
drop policy if exists "push_admin_read" on public.push_subscriptions;
create policy "push_own" on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "push_admin_read" on public.push_subscriptions for select to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------
-- 11) Anuncios (barra superior)
-- ---------------------------------------------------------------------
create table if not exists public.announcements (
  id         uuid primary key default gen_random_uuid(),
  message    text not null check (char_length(message) between 1 and 500),
  level      text not null default 'info' check (level in ('info', 'aviso', 'evento')),
  active     boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.announcements enable row level security;
drop policy if exists "ann_read" on public.announcements;
drop policy if exists "ann_admin" on public.announcements;
create policy "ann_read" on public.announcements for select to anon, authenticated using (active or public.is_admin());
create policy "ann_admin" on public.announcements for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 12) Contadores y notificaciones automáticas
-- ---------------------------------------------------------------------
create or replace function public.bw_notify(p_user uuid, p_actor uuid, p_type text, p_text text, p_post uuid default null, p_link text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null or p_user = p_actor then return; end if;
  insert into notifications (user_id, actor_id, type, text, post_id, link) values (p_user, p_actor, p_type, left(p_text, 200), p_post, p_link);
end $$;
revoke all on function public.bw_notify(uuid, uuid, text, text, uuid, text) from public, anon, authenticated;

create or replace function public.bw_on_like()
returns trigger language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  perform set_config('bw.internal', '1', true);
  if tg_op = 'INSERT' then
    update posts set likes_count = likes_count + 1 where id = new.post_id returning user_id into owner;
    perform bw_notify(owner, new.user_id, 'like', 'le ha gustado tu publicación', new.post_id);
  else
    update posts set likes_count = greatest(0, likes_count - 1) where id = old.post_id;
  end if;
  perform set_config('bw.internal', '', true);
  return null;
end $$;
drop trigger if exists bw_on_like on public.likes;
create trigger bw_on_like after insert or delete on public.likes for each row execute function public.bw_on_like();

create or replace function public.bw_on_comment()
returns trigger language plpgsql security definer set search_path = public as $$
declare owner uuid;
begin
  perform set_config('bw.internal', '1', true);
  if tg_op = 'INSERT' then
    update posts set comments_count = comments_count + 1 where id = new.post_id returning user_id into owner;
    perform bw_notify(owner, new.user_id, 'comment', 'ha comentado: ' || left(new.text, 80), new.post_id);
  else
    update posts set comments_count = greatest(0, comments_count - 1) where id = old.post_id;
  end if;
  perform set_config('bw.internal', '', true);
  return null;
end $$;
drop trigger if exists bw_on_comment on public.comments;
create trigger bw_on_comment after insert or delete on public.comments for each row execute function public.bw_on_comment();

create or replace function public.bw_on_follow()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform bw_notify(new.following_id, new.follower_id, 'follow', 'ha empezado a seguirte');
  return null;
end $$;
drop trigger if exists bw_on_follow on public.follows;
create trigger bw_on_follow after insert on public.follows for each row execute function public.bw_on_follow();

create or replace function public.bw_on_attend()
returns trigger language plpgsql security definer set search_path = public as $$
declare ev record;
begin
  select user_id, title into ev from events where id = new.event_id;
  if found then perform bw_notify(ev.user_id, new.user_id, 'event', 'se apunta a tu quedada «' || ev.title || '»', null, '/comunidad?tab=quedadas'); end if;
  return null;
end $$;
drop trigger if exists bw_on_attend on public.event_attendees;
create trigger bw_on_attend after insert on public.event_attendees for each row execute function public.bw_on_attend();

-- Push inmediato (me gusta, comentarios, seguidores, mensajes…): avisa a la función "push".
-- Solo funciona si has rellenado app_config (ver cron.sql). Si no, no hace nada.
create or replace function public.bw_push_hook()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare
  url text := (select value from app_config where key = 'push_url');
  secret text := (select value from app_config where key = 'cron_secret');
begin
  if url is null or secret is null then return null; end if;
  -- Los avisos de olas y los mensajes masivos ya mandan su propio push
  if tg_table_name = 'notifications' and (to_jsonb(new) ->> 'type') in ('system', 'alert') then return null; end if;
  begin
    perform net.http_post(
      url := url,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', secret),
      body := jsonb_build_object('type', case when tg_table_name = 'messages' then 'message' else 'notification' end, 'id', new.id)
    );
  exception when others then null; -- sin pg_net o sin red: la notificación sigue en la campana
  end;
  return null;
end $$;
drop trigger if exists bw_push_notification on public.notifications;
create trigger bw_push_notification after insert on public.notifications for each row execute function public.bw_push_hook();
drop trigger if exists bw_push_message on public.messages;
create trigger bw_push_message after insert on public.messages for each row execute function public.bw_push_hook();

-- ---------------------------------------------------------------------
-- 13) Funciones para la web
-- ---------------------------------------------------------------------
create or replace function public.username_taken(p_username text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where username = lower(p_username));
$$;
grant execute on function public.username_taken(text) to anon, authenticated;

-- Borrar mi cuenta (las fotos las borra antes la web con la API de Storage)
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'Inicia sesión'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------------
-- 14) Administración (todas comprueban is_admin() en el servidor)
-- ---------------------------------------------------------------------
create or replace function public.admin_users()
returns table (
  user_id uuid, email text, username text, name text, avatar text, created_at timestamptz, last_sign_in_at timestamptz,
  confirmed boolean, blocked boolean, verified boolean, is_admin boolean, posts int, sessions int
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not is_admin() then raise exception 'Solo administradores'; end if;
  return query
  select u.id, u.email::text, p.username, p.name, p.avatar, u.created_at, u.last_sign_in_at,
         u.email_confirmed_at is not null, is_blocked(u.id), coalesce(p.verified, false),
         exists (select 1 from admins a where a.user_id = u.id),
         (select count(*)::int from posts x where x.user_id = u.id),
         (select count(*)::int from sessions s where s.user_id = u.id)
  from auth.users u left join profiles p on p.id = u.id
  order by u.created_at desc;
end $$;

create or replace function public.admin_set_blocked(p_user uuid, p_blocked boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Solo administradores'; end if;
  if p_user = auth.uid() then raise exception 'No puedes bloquearte a ti mismo'; end if;
  if p_blocked then
    insert into blocked (user_id, reason) values (p_user, p_reason) on conflict (user_id) do update set reason = excluded.reason;
  else
    delete from blocked where user_id = p_user;
  end if;
end $$;

create or replace function public.admin_set_verified(p_user uuid, p_verified boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Solo administradores'; end if;
  update profiles set verified = p_verified where id = p_user;
end $$;

create or replace function public.admin_delete_user(p_user uuid)
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if not is_admin() then raise exception 'Solo administradores'; end if;
  if p_user = auth.uid() then raise exception 'No puedes eliminar tu propia cuenta desde el panel'; end if;
  delete from auth.users where id = p_user;
end $$;

-- Notificación (campana) a todos. El push lo envía la función "push" (type: broadcast).
create or replace function public.admin_broadcast(p_title text, p_body text, p_link text default null)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_admin() then raise exception 'Solo administradores'; end if;
  insert into notifications (user_id, actor_id, type, text, link)
  select id, null, 'system', left(coalesce(nullif(p_title, '') || ': ', '') || p_body, 200), p_link from profiles;
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.admin_users() from public, anon;
revoke all on function public.admin_set_blocked(uuid, boolean, text) from public, anon;
revoke all on function public.admin_set_verified(uuid, boolean) from public, anon;
revoke all on function public.admin_delete_user(uuid) from public, anon;
revoke all on function public.admin_broadcast(text, text, text) from public, anon;
grant execute on function public.admin_users() to authenticated;
grant execute on function public.admin_set_blocked(uuid, boolean, text) to authenticated;
grant execute on function public.admin_set_verified(uuid, boolean) to authenticated;
grant execute on function public.admin_delete_user(uuid) to authenticated;
grant execute on function public.admin_broadcast(text, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- 15) Analíticas de visitas (sin cookies ni IPs)
-- ---------------------------------------------------------------------
create table if not exists public.visits (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  session_id text, path text, referrer text, user_agent text,
  kind text, agent text, device text, browser text, os text, lang text, tz text, screen text,
  country text, username text
);
create index if not exists visits_created_idx on public.visits (created_at desc);
alter table public.visits enable row level security;
drop policy if exists "visits_admin" on public.visits;
drop policy if exists "visits_admin_del" on public.visits;
create policy "visits_admin" on public.visits for select to authenticated using (public.is_admin());
create policy "visits_admin_del" on public.visits for delete to authenticated using (public.is_admin());

create or replace function public.track(p jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  h json := nullif(current_setting('request.headers', true), '')::json;
begin
  insert into visits (session_id, path, referrer, user_agent, kind, agent, device, browser, os, lang, tz, screen, country, username)
  values (
    left(p ->> 'session_id', 64), left(p ->> 'path', 200), left(p ->> 'referrer', 300),
    left(coalesce(h ->> 'user-agent', p ->> 'user_agent'), 400),
    left(p ->> 'kind', 20), left(p ->> 'agent', 60), left(p ->> 'device', 20), left(p ->> 'browser', 40),
    left(p ->> 'os', 40), left(p ->> 'lang', 20), left(p ->> 'tz', 60), left(p ->> 'screen', 20),
    left(h ->> 'cf-ipcountry', 4),
    (select username from profiles where id = auth.uid())
  );
  if random() < 0.01 then delete from visits where created_at < now() - interval '180 days'; end if;
end $$;
revoke all on function public.track(jsonb) from public;
grant execute on function public.track(jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 16) Fotos (Storage): bucket público "media", cada usuario en su carpeta
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 6291456, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "media_read" on storage.objects;
drop policy if exists "media_insert" on storage.objects;
drop policy if exists "media_update" on storage.objects;
drop policy if exists "media_delete" on storage.objects;
create policy "media_read" on storage.objects for select to anon, authenticated using (bucket_id = 'media');
create policy "media_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text and not public.is_blocked(auth.uid()));
create policy "media_update" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ---------------------------------------------------------------------
-- 17) Tu cuenta de administrador
--     Regístrate primero en la web con este correo y vuelve a ejecutar este bloque.
-- ---------------------------------------------------------------------
insert into public.admins (user_id)
select id from auth.users where lower(email) = 'mhaskimr@gmail.com'
on conflict do nothing;

-- Comprobación: debe salir tu email (si sale vacío, regístrate y ejecuta de nuevo el bloque 17)
select u.email as administrador from public.admins a join auth.users u on u.id = a.user_id;
