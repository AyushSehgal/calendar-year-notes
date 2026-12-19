-- Year pages: initial schema
-- A "page" is one year of twelve month notepads. Who can see it is decided by
-- page_members: a private page has only its owner as a member; a shared page
-- has more. Every table is protected by row level security.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Types and tables
-- ---------------------------------------------------------------------------

create type public.page_role as enum ('owner', 'editor', 'viewer');

create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  email        text,
  display_name text,
  avatar_url   text,
  created_at   timestamptz not null default now()
);

create table public.pages (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 80),
  year       int  not null check (year between 1900 and 2200),
  owner_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.page_members (
  page_id    uuid not null references public.pages (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       public.page_role not null default 'editor',
  created_at timestamptz not null default now(),
  primary key (page_id, user_id)
);
create index page_members_user_idx on public.page_members (user_id);

-- Invites for people who have not signed in yet. They become memberships the
-- first time that email address signs in.
create table public.page_invites (
  page_id    uuid not null references public.pages (id) on delete cascade,
  email      text not null check (email = lower(email) and position('@' in email) > 1),
  role       public.page_role not null default 'editor' check (role <> 'owner'),
  invited_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (page_id, email)
);

create table public.items (
  id         uuid primary key default gen_random_uuid(),
  page_id    uuid not null references public.pages (id) on delete cascade,
  month      smallint not null check (month between 0 and 11),
  day        smallint check (day between 1 and 31),
  end_day    smallint check (end_day between 1 and 31),
  "time"     time,
  text       text not null check (char_length(text) between 1 and 500),
  value      text check (char_length(value) <= 20),
  score      smallint check (score between 0 and 10),
  color      text not null default 'blue' check (color in ('blue', 'red', 'green', 'ink')),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_day is null or (day is not null and end_day > day))
);
create index items_page_idx on public.items (page_id, month);

-- ---------------------------------------------------------------------------
-- Helper functions (security definer so policies don't recurse)
-- ---------------------------------------------------------------------------

create or replace function public.my_page_role(p uuid)
returns public.page_role
language sql stable security definer set search_path = ''
as $$
  select role from public.page_members where page_id = p and user_id = auth.uid()
$$;

create or replace function public.is_page_member(p uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select public.my_page_role(p) is not null $$;

create or replace function public.can_edit_page(p uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(public.my_page_role(p) in ('owner', 'editor'), false) $$;

create or replace function public.is_page_owner(p uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(public.my_page_role(p) = 'owner', false) $$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

-- The creator of a page becomes its owner member.
create or replace function public.add_page_owner()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.page_members (page_id, user_id, role)
  values (new.id, new.owner_id, 'owner')
  on conflict (page_id, user_id) do update set role = 'owner';
  return new;
end $$;

create trigger pages_add_owner
  after insert on public.pages
  for each row execute function public.add_page_owner();

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at := now(); return new; end $$;

create trigger items_touch
  before update on public.items
  for each row execute function public.touch_updated_at();

-- Turn pending invites for a confirmed email into memberships.
create or replace function public.claim_invites_for(uid uuid)
returns int language plpgsql security definer set search_path = ''
as $$
declare
  addr text;
  n int;
begin
  select lower(email) into addr from auth.users
   where id = uid and email_confirmed_at is not null;
  if addr is null then return 0; end if;

  insert into public.page_members (page_id, user_id, role)
  select page_id, uid, role from public.page_invites where email = addr
  on conflict (page_id, user_id) do nothing;
  get diagnostics n = row_count;

  delete from public.page_invites where email = addr;
  return n;
end $$;

-- Called by the app after sign-in.
create or replace function public.claim_my_invites()
returns int language sql security definer set search_path = ''
as $$ select public.claim_invites_for(auth.uid()) $$;

-- A profile row for every new account, then pick up any invites.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name, avatar_url)
  values (
    new.id,
    lower(new.email),
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  perform public.claim_invites_for(new.id);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Sharing RPC: add someone by email. Existing accounts become members right
-- away; anyone else gets a pending invite.
-- ---------------------------------------------------------------------------

create or replace function public.share_page(p uuid, invitee_email text, new_role public.page_role default 'editor')
returns text language plpgsql security definer set search_path = ''
as $$
declare
  addr text := lower(trim(invitee_email));
  target uuid;
begin
  if not public.is_page_owner(p) then
    raise exception 'Only the page owner can share it' using errcode = '42501';
  end if;
  if new_role = 'owner' then
    raise exception 'A page has one owner' using errcode = '22023';
  end if;
  if position('@' in addr) < 2 then
    raise exception 'That is not an email address' using errcode = '22023';
  end if;

  select id into target from public.profiles where email = addr;
  if target is not null then
    if target = auth.uid() then return 'self'; end if;
    insert into public.page_members (page_id, user_id, role)
    values (p, target, new_role)
    on conflict (page_id, user_id) do update set role = excluded.role
      where public.page_members.role <> 'owner';
    return 'added';
  end if;

  insert into public.page_invites (page_id, email, role)
  values (p, addr, new_role)
  on conflict (page_id, email) do update set role = excluded.role;
  return 'invited';
end $$;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.profiles     enable row level security;
alter table public.pages        enable row level security;
alter table public.page_members enable row level security;
alter table public.page_invites enable row level security;
alter table public.items        enable row level security;

-- profiles: yourself, and anyone you share a page with
create policy profiles_select on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or exists (
      select 1 from public.page_members a
      join public.page_members b on a.page_id = b.page_id
      where a.user_id = auth.uid() and b.user_id = profiles.id
    )
  );
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- pages
create policy pages_select on public.pages for select to authenticated
  using (owner_id = auth.uid() or public.is_page_member(id));
create policy pages_insert on public.pages for insert to authenticated
  with check (owner_id = auth.uid());
create policy pages_update on public.pages for update to authenticated
  using (public.can_edit_page(id)) with check (public.can_edit_page(id));
create policy pages_delete on public.pages for delete to authenticated
  using (owner_id = auth.uid());

-- page_members: members see each other; the owner manages; anyone but the owner may leave
create policy members_select on public.page_members for select to authenticated
  using (public.is_page_member(page_id));
create policy members_insert on public.page_members for insert to authenticated
  with check (public.is_page_owner(page_id) and role <> 'owner');
create policy members_update on public.page_members for update to authenticated
  using (public.is_page_owner(page_id) and user_id <> auth.uid())
  with check (public.is_page_owner(page_id) and role <> 'owner');
create policy members_delete on public.page_members for delete to authenticated
  using (
    (public.is_page_owner(page_id) and user_id <> auth.uid())
    or (user_id = auth.uid() and role <> 'owner')
  );

-- page_invites: only the owner sees and cancels them (created through share_page)
create policy invites_select on public.page_invites for select to authenticated
  using (public.is_page_owner(page_id));
create policy invites_delete on public.page_invites for delete to authenticated
  using (public.is_page_owner(page_id));

-- items: members read, owners and editors write
create policy items_select on public.items for select to authenticated
  using (public.is_page_member(page_id));
create policy items_insert on public.items for insert to authenticated
  with check (public.can_edit_page(page_id) and created_by = auth.uid());
create policy items_update on public.items for update to authenticated
  using (public.can_edit_page(page_id)) with check (public.can_edit_page(page_id));
create policy items_delete on public.items for delete to authenticated
  using (public.can_edit_page(page_id));

-- ---------------------------------------------------------------------------
-- Grants: nothing for signed-out visitors; column limits for updates
-- ---------------------------------------------------------------------------

revoke all on public.profiles, public.pages, public.page_members, public.page_invites, public.items from anon;
revoke update on public.pages, public.page_members, public.profiles, public.items from authenticated;
grant select, insert, delete on public.pages, public.page_members, public.items to authenticated;
grant select on public.profiles to authenticated;
grant select, delete on public.page_invites to authenticated;
grant update (name, year) on public.pages to authenticated;
grant update (role) on public.page_members to authenticated;
grant update (display_name, avatar_url) on public.profiles to authenticated;
grant update (page_id, month, day, end_day, "time", text, value, score, color) on public.items to authenticated;

revoke execute on function public.claim_invites_for(uuid) from public, anon, authenticated;
revoke execute on function public.share_page(uuid, text, public.page_role) from public, anon;
revoke execute on function public.claim_my_invites() from public, anon;
grant execute on function public.share_page(uuid, text, public.page_role) to authenticated;
grant execute on function public.claim_my_invites() to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.items, public.pages, public.page_members;
  end if;
end $$;
