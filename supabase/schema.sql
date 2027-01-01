-- Lời Hằng Sống — Supabase Schema & Strict Row-Level Security (RLS)
-- Run this entire file in Supabase Dashboard → SQL Editor.

-- 1. Team Members (Admin / Mod RBAC whitelist by verified Gmail)
create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  name text not null,
  role text not null default 'mod' check (role in ('admin', 'mod')),
  outfit text not null default 'sage' check (outfit in ('sage', 'bronze', 'indigo', 'linen')),
  can_add_lessons boolean not null default false,
  can_edit_info_and_schedule boolean not null default false,
  can_edit_video boolean not null default false,
  can_edit_questions boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. Stages & Rewind Checkpoints
create table if not exists public.stages (
  stage integer primary key,
  title text not null,
  subtitle text not null default '',
  unlock_date date not null,
  thread_insight_1 text not null default '',
  thread_insight_2 text not null default '',
  fallback_anchor_ref text not null default '',
  fallback_anchor_text text not null default '',
  updated_at timestamptz not null default now()
);

-- 3. Lessons
create table if not exists public.lessons (
  id text primary key,
  index integer not null unique,
  stage integer not null references public.stages(stage) on delete cascade,
  topic text not null,
  book text not null,
  principle_code text not null default 'NT1',
  chapter_id text,
  passage_ref text,
  owner_email text references public.team_members(email) on update cascade on delete set null,
  unlock_date date not null,
  youtube_id text,
  youtube_url text,
  vtt_path text,
  study_questions jsonb not null default '[]'::jsonb,
  video_questions jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- 4. Helper functions reading verified email from Supabase Google OAuth JWT
create or replace function public.current_email()
returns text language sql stable as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.team_members
    where email = public.current_email() and role = 'admin'
  );
$$;

create or replace function public.is_team_member()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.team_members
    where email = public.current_email()
  );
$$;

create or replace function public.can_mod_add_lessons()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.team_members
    where email = public.current_email() and (role = 'admin' or can_add_lessons = true)
  );
$$;

-- 5. Enable Row-Level Security (RLS)
alter table public.team_members enable row level security;
alter table public.stages enable row level security;
alter table public.lessons enable row level security;

-- team_members policies
drop policy if exists "admin full team access" on public.team_members;
create policy "admin full team access" on public.team_members
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "member read self" on public.team_members;
create policy "member read self" on public.team_members
  for select using (email = public.current_email());

-- stages policies
drop policy if exists "public read stages" on public.stages;
create policy "public read stages" on public.stages
  for select using (true);

drop policy if exists "admin write stages" on public.stages;
create policy "admin write stages" on public.stages
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "mod insert stages when allowed" on public.stages;
create policy "mod insert stages when allowed" on public.stages
  for insert with check (public.can_mod_add_lessons());

-- lessons policies
-- Learners can only read unlocked lessons; Admin reads all; Mod reads only assigned lessons.
drop policy if exists "read lessons by role" on public.lessons;
create policy "read lessons by role" on public.lessons
  for select using (
    public.is_admin()
    or (public.is_team_member() and owner_email = public.current_email())
    or (unlock_date <= current_date and passage_ref is not null and youtube_id is not null)
  );

drop policy if exists "admin full lessons access" on public.lessons;
create policy "admin full lessons access" on public.lessons
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "mod update own lessons" on public.lessons;
create policy "mod update own lessons" on public.lessons
  for update
  using (public.is_team_member() and owner_email = public.current_email())
  with check (public.is_team_member() and owner_email = public.current_email());

drop policy if exists "mod insert lessons when allowed" on public.lessons;
create policy "mod insert lessons when allowed" on public.lessons
  for insert with check (public.can_mod_add_lessons() and owner_email = public.current_email());

-- Enforce granular Mod column permissions on UPDATE
create or replace function public.enforce_lesson_mod_permissions()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  m public.team_members%rowtype;
begin
  if public.is_admin() then
    return new;
  end if;

  select * into m from public.team_members where email = public.current_email();
  if not found then
    raise exception 'Team member required to update lessons';
  end if;

  if not m.can_edit_info_and_schedule and (
    old.topic is distinct from new.topic
    or old.book is distinct from new.book
    or old.principle_code is distinct from new.principle_code
    or old.chapter_id is distinct from new.chapter_id
    or old.passage_ref is distinct from new.passage_ref
    or old.unlock_date is distinct from new.unlock_date
    or old.stage is distinct from new.stage
    or old.index is distinct from new.index
    or old.owner_email is distinct from new.owner_email
  ) then
    raise exception 'Permission denied: can_edit_info_and_schedule';
  end if;

  if not m.can_edit_video and (
    old.youtube_id is distinct from new.youtube_id
    or old.youtube_url is distinct from new.youtube_url
    or old.vtt_path is distinct from new.vtt_path
  ) then
    raise exception 'Permission denied: can_edit_video';
  end if;

  if not m.can_edit_questions and (
    old.study_questions is distinct from new.study_questions
    or old.video_questions is distinct from new.video_questions
  ) then
    raise exception 'Permission denied: can_edit_questions';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_lesson_mod_permissions on public.lessons;
create trigger trg_enforce_lesson_mod_permissions
  before update on public.lessons
  for each row execute function public.enforce_lesson_mod_permissions();

-- 6. Seed initial team (replace placeholder emails with real Gmail addresses!)
insert into public.team_members (email, name, role, outfit, can_add_lessons, can_edit_info_and_schedule, can_edit_video, can_edit_questions)
values
  ('thao@gmail.com', 'Thảo', 'admin', 'bronze', true, true, true, true),
  ('quan@gmail.com', 'Quân', 'mod', 'sage', false, false, false, true),
  ('khoa@gmail.com', 'Khoa', 'mod', 'indigo', false, false, false, true),
  ('giao@gmail.com', 'Giao', 'mod', 'linen', false, false, false, true)
on conflict (email) do nothing;
