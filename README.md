# Year pages

A whole year on one screen: twelve month notepads per page, shared with the people who need them.

- **Pages** are one year each (Home 2027, Work 2027…). Make as many as you like.
- **Private by default.** A new page is visible only to you. **Share** invites people by email as *Can edit* or *Can view*, page by page, so the people you share a page with see that page and nothing else.
- **Quick-add shorthand** in every month: `15th: Dentist` sets the day, `22-25: Conference` a range, `Deal (10M) 8/10` a tracked value and a confidence score. Tracked values are totalled per month and for the year, plain and weighted by confidence.
- **Live.** Changes show up on everyone's screen without reloading.
- **Google Calendar:** any dated entry has an *Add to Google Calendar* link. Automatic sync is planned (see [PLAN.md](PLAN.md)).
- Works on phones and can be added to the home screen.

Stack: React + TypeScript (Vite), Supabase (Postgres, sign-in, realtime), hosted on Vercel. All access control lives in the database as row level security, so the rules hold no matter what the front end does.

## Setup (about 20 minutes)

### 1. Supabase project

1. Create a free project at [supabase.com](https://supabase.com). Pick a region near you.
2. **SQL Editor → New query**, paste all of [`supabase/migrations/20261219000000_init.sql`](supabase/migrations/20261219000000_init.sql) and run it.
   (Or with the Supabase CLI: `supabase link` then `supabase db push`.)
3. **Project Settings → API**: copy the *Project URL*, the *anon public* key and the *service_role* key.

### 2. Google sign-in

1. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials) create a project, then **Create credentials → OAuth client ID → Web application**.
2. Under *Authorized redirect URIs* add `https://<your-project>.supabase.co/auth/v1/callback`.
3. In Supabase: **Authentication → Sign In / Providers → Google**, turn it on and paste the client ID and secret.
4. In Supabase: **Authentication → URL Configuration**, set *Site URL* to your Vercel address (step 4) and add `http://localhost:5173` to *Redirect URLs*.

Email sign-in links work out of the box for anyone without a Google account. Supabase's built-in mailer sends only a few emails an hour; add your own SMTP under **Authentication → Emails** if people use it a lot.

### 3. Run it locally

```bash
cp .env.example .env.local     # fill in the URL, anon key and service_role key
npm install
npm run dev                    # http://localhost:5173
```

Sign in once. To bring in existing pages, write them as JSON in the format of [`scripts/seed.example.json`](scripts/seed.example.json), save them under `private/` (git-ignored, so personal data never gets committed) and import them into your account:

```bash
npm run import-seed -- you@example.com private/pages.json --dry-run
npm run import-seed -- you@example.com private/pages.json
```

Imported pages start private. Open one, press **Share** and invite people.

### 4. Deploy to Vercel

1. Import this repo at [vercel.com/new](https://vercel.com/new). It detects Vite.
2. Add environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` only. **Never** add the service_role key.
3. Deploy, then put the Vercel address in Supabase's *Site URL* (step 2.4).

## How sharing works

| Who | Sees the page | Adds and edits entries | Renames | Shares, removes people, deletes |
|---|---|---|---|---|
| Owner | ✓ | ✓ | ✓ | ✓ |
| Can edit | ✓ | ✓ | ✓ | |
| Can view | ✓ | | | |
| Anyone else | | | | |

Inviting an email that already has an account adds them immediately. Otherwise the invite waits and turns into access the first time they sign in with that address. Anyone other than the owner can leave a page.

## Development

```bash
npm test                 # quick-add parsing, totals, calendar links
./scripts/test-db.sh     # migration + 18 access-rule checks on a local Postgres
npm run build
```

```
supabase/migrations/   schema, access rules, sharing functions
supabase/tests/        auth stand-in + access-rule checks for plain Postgres
src/lib/               types, Supabase client, shorthand parsing
src/hooks/data.ts      session, live pages and entries
src/components/        board, dialogs, sign-in
scripts/               seed import, db test runner
```
