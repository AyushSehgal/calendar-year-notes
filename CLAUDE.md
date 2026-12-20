# Year pages

Shared year planner: pages of twelve month notepads. React 19 + TypeScript + Vite front end, Supabase (Postgres + auth + realtime) back end, Vercel hosting. See README.md for setup and PLAN.md for the roadmap.

## Commands
- `npm run dev`: local app (needs `.env.local`, see `.env.example`)
- `npm test`: vitest unit tests (`src/lib/*.test.ts`)
- `npm run build`: type-check and build; run before committing
- `./scripts/test-db.sh`: applies migrations to a scratch Postgres with a stub `auth` schema and runs the access-rule checks. Set `PGURL` if Postgres isn't at `postgres://postgres@localhost:5432/postgres`.
- `npm run import-seed -- <email> <file.json>...`: loads pages from JSON (format: `scripts/seed.example.json`) with the service role key

## Rules of the codebase
- **Security lives in the database.** Every table has row level security; never rely on the UI to hide or block something. Any schema change goes in a new file in `supabase/migrations/` (never edit an applied migration), and any new rule gets a check in `supabase/tests/rls_test.sql`.
- The browser only ever has the anon key. The service role key is for `scripts/` only.
- Membership drives everything: `page_members` decides who sees a page; the helpers `is_page_member`, `can_edit_page`, `is_page_owner` are `security definer` to avoid policy recursion.
- Sharing goes through the `share_page` RPC, not direct inserts, so invites for new emails work.
- Items: `month` is 0–11; `day`/`end_day` optional; `end_day` must be after `day`. Undated items keep insertion order (`created_at`). An entry is just a note: there are no value or confidence fields (removed in `20261220000000_entries_are_just_notes.sql`), so don't parse money or scores out of the text.
- Realtime: `useItems` listens per page; delete events can't be filtered by column, so they're matched by id.
- Personal data (seed JSON for `import-seed`) lives in `private/`, which is git-ignored. Never commit real entries; tests and examples use made-up data.
- Quick-add shorthand parsing is in `src/lib/parse.ts`; keep its tests passing when changing it.
- Month grid layout (week padding, multi-day lanes, "+N more") is in `src/lib/calendar.ts` and is shared by the month view and the printed sheets (`MonthGrid`). Weeks start on Sunday; sheets are US Letter landscape and only render while printing.
- Styling is plain CSS in `src/styles.css` with light/dark via `light-dark()`. Keep 44px touch targets and 16px inputs (iOS zoom).
