-- Newer Supabase projects no longer grant table privileges to the API roles
-- by default, so the service role (used only by scripts/, e.g. import-seed)
-- needs explicit grants. It bypasses row level security by design; the
-- browser never has this key.
grant usage on schema public to service_role;
grant select, insert, update, delete
  on public.profiles, public.pages, public.page_members, public.page_invites, public.items
  to service_role;
