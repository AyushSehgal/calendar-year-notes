-- Access-rule checks. Run on a scratch database after stub_auth.sql and the
-- migration:  psql -v ON_ERROR_STOP=1 -f rls_test.sql
-- Every check raises an exception when it fails.
\set ON_ERROR_STOP 1

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@example.com', now(), '{"full_name":"Alice"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@example.com',   now(), '{"full_name":"Bob"}'),
  ('00000000-0000-0000-0000-00000000000c', 'stranger@example.com', now(), '{}');

create or replace function pg_temp.check(ok boolean, what text) returns void language plpgsql as
$$ begin if not ok then raise exception 'FAILED: %', what; end if; raise notice 'ok  %', what; end $$;

-- Alice creates a shared home page and a private work page
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.pages (id, name, year) values
  ('11111111-1111-1111-1111-111111111111', 'Home', 2027),
  ('22222222-2222-2222-2222-222222222222', 'Work', 2027);
insert into public.items (page_id, month, day, text) values
  ('11111111-1111-1111-1111-111111111111', 4, 15, 'Dentist'),
  ('22222222-2222-2222-2222-222222222222', 4, 15, 'Quarterly review');
select pg_temp.check((select count(*) from public.pages) = 2, 'owner sees both pages');
select pg_temp.check(public.share_page('11111111-1111-1111-1111-111111111111', 'Bob@Example.com', 'editor') = 'added', 'share with existing account adds member');
select pg_temp.check(public.share_page('11111111-1111-1111-1111-111111111111', 'carol@example.com', 'viewer') = 'invited', 'share with new email makes invite');

-- Bob: sees the home page only, can edit it
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check((select count(*) from public.pages) = 1, 'editor sees only the shared page');
select pg_temp.check((select count(*) from public.items) = 1, 'editor sees only shared items');
insert into public.items (page_id, month, text) values ('11111111-1111-1111-1111-111111111111', 1, 'Groceries');
select pg_temp.check((select count(*) from public.items) = 2, 'editor can add items');
do $$ begin
  begin
    perform public.share_page('11111111-1111-1111-1111-111111111111', 'x@example.com', 'editor');
    raise exception 'FAILED: editor could share';
  exception when insufficient_privilege then raise notice 'ok  editor cannot share'; end;
end $$;
do $$ begin
  begin
    update public.pages set owner_id = auth.uid() where id = '11111111-1111-1111-1111-111111111111';
  exception when insufficient_privilege then raise notice 'ok  owner column is not writable'; end;
end $$;
reset role;
select pg_temp.check((select owner_id from public.pages where name = 'Home') = '00000000-0000-0000-0000-00000000000a', 'editor cannot take ownership');

-- Stranger: sees nothing, writes nothing
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select pg_temp.check((select count(*) from public.pages) = 0, 'stranger sees no pages');
select pg_temp.check((select count(*) from public.items) = 0, 'stranger sees no items');
select pg_temp.check((select count(*) from public.profiles) = 1, 'stranger sees only own profile');
do $$ begin
  begin
    insert into public.items (page_id, month, text) values ('22222222-2222-2222-2222-222222222222', 0, 'sneaky');
    raise exception 'FAILED: stranger wrote to private page';
  exception when insufficient_privilege then raise notice 'ok  stranger cannot write'; end;
end $$;
update public.items set text = 'changed';
delete from public.items;
reset role;
select pg_temp.check((select count(*) from public.items where text = 'changed') = 0 and (select count(*) from public.items) = 3, 'stranger cannot change or delete');

-- Carol signs up later and picks up the viewer invite
insert into auth.users (id, email, email_confirmed_at) values ('00000000-0000-0000-0000-00000000000d', 'carol@example.com', now());
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select pg_temp.check((select count(*) from public.pages) = 1, 'invitee sees shared page after sign-up');
do $$ begin
  begin
    insert into public.items (page_id, month, text, created_by) values ('11111111-1111-1111-1111-111111111111', 0, 'x', auth.uid());
    raise exception 'FAILED: viewer wrote';
  exception when insufficient_privilege then raise notice 'ok  viewer cannot write'; end;
end $$;

-- Signed-out visitor
set role anon;
set request.jwt.claim.sub = '';
do $$ begin
  begin
    perform count(*) from public.items;
    raise exception 'FAILED: anon read items';
  exception when insufficient_privilege then raise notice 'ok  signed-out visitor is refused'; end;
end $$;
reset role;

-- Owner removes Bob; Bob loses access
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
delete from public.page_members where user_id = '00000000-0000-0000-0000-00000000000b';
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check((select count(*) from public.pages) = 0, 'removed member loses access');
reset role;

-- Service role (scripts only): reads everything and can import a page for someone
set role service_role;
select pg_temp.check((select count(*) from public.pages) = 2, 'service role sees all pages');
insert into public.pages (id, name, year, owner_id) values
  ('33333333-3333-3333-3333-333333333333', 'Imported', 2027, '00000000-0000-0000-0000-00000000000a');
insert into public.items (page_id, month, text, created_by) values
  ('33333333-3333-3333-3333-333333333333', 0, 'imported line', '00000000-0000-0000-0000-00000000000a');
reset role;
select pg_temp.check((select role from public.page_members where page_id = '33333333-3333-3333-3333-333333333333') = 'owner', 'imported page gets its owner as member');
