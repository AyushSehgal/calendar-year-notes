# Plan

## Why a standalone app

The first version ran as a Claude artifact. Moving it out gives:

- people can sign in without Claude accounts (Google or an email link);
- sharing per page, not one audience for every shared page;
- its own address, installable on phones;
- room for real Google Calendar sync.

## Data model

- `pages`: one year of notes (name, year, owner).
- `page_members`: who can open a page and their role (`owner`, `editor`, `viewer`). A private page is one whose only member is its owner.
- `page_invites`: emails invited before they have an account; claimed on first sign-in.
- `items`: entries on a page: month, optional day / end day / time, text, optional value (`10M`) and confidence (0–10), colour.
- `profiles`: name and email per account, visible only to people who share a page.

Every rule is enforced by row level security in Postgres (`supabase/migrations`), tested by `supabase/tests/rls_test.sql`.

## Milestones

### v0.1: done in this repo
- [x] Schema, access rules, sharing by email with roles, invites for new people
- [x] Sign in with Google or an email link
- [x] Year board with twelve month notepads, quick-add shorthand, edit dialog
- [x] Tracked value totals per month and per year, weighted by confidence
- [x] Live updates across devices
- [x] "Add to Google Calendar" links for dated entries
- [x] Import of existing pages from JSON (`npm run import-seed`)
- [x] Installable on phones (web manifest)

### v0.2: Google Calendar sync
- Add the `https://www.googleapis.com/auth/calendar.events` scope to Google sign-in and keep the refresh token (Supabase returns `provider_refresh_token` on sign-in; store it server-side only).
- Per page: "Sync to my calendar" creates a calendar named after the page (e.g. *Home 2027*) in that person's Google account.
- A Supabase Edge Function, run on a database webhook when an item with a day changes, upserts the event for every member who turned sync on. Store `google_event_id` per member and item.
- Optional later: read events back from a chosen Google calendar into a month as read-only lines.
- **Google review:** the calendar scope is "sensitive". Until the OAuth app is verified, people see an "unverified app" screen and only up to 100 test users can sign in. Fine for a small group; submit for verification before opening it up.

### Later ideas
- Offline support (service worker cache plus a write queue).
- Copy a page into the next year, keeping recurring lines.
- Per-month free-text notes beside the entries.
- Comments or reactions on entries.
- Export a page as PDF or image for printing.
- Custom categories in place of the fixed colours.
