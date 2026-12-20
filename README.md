# Year pages

A whole year on one screen: twelve month notepads per page, each page shared with just the people who need it. Jot things down the way you would on a wall planner (`15th: Dentist`, `22-25: Conference`) and everyone you share with sees the change straight away.

**Use it now: https://year-pages.vercel.app**

Works on phones and laptops, and can be added to your home screen like an app.

## Getting started

1. Open the site and sign in with Google, or type your email and press **Email me a link**.
2. Press **+ New page**, give it a name and a year (say *Home 2027*), and press **Create**.
3. Start typing into any month's **Add a note** box and press Enter.

Your pages sit in tabs along the top. A 🔒 on a tab means only you can see that page.

## Writing in a month

Each month is a notepad. Type a line and press Enter. Start it with a date and the date is filled in for you:

| You type | You get |
| --- | --- |
| `15th: Dentist` | *Dentist* on the 15th (`15: Dentist` and `15. Dentist` work too) |
| `22-25: Conference` | *Conference* from the 22nd to the 25th |
| `Renew passport` | a plain note, no date |

Dated lines are sorted by day. Undated ones stay in the order you added them.

Press **+** next to the box instead of Enter to open the full form straight away. **Tap any line** to edit it: change the text, move it to another month, set a day, a day range or a time, or its colour (blue, red, green or black). The form also shows who added the line.

## Month view

Switch between **Year** and **Month** above the board. Month shows one month as a calendar grid, Sunday to Saturday. Multi-day plans run across the days as a bar, and a busy day shows its first few lines and **+N more**. Click a day to see everything on it and add to it, or click a line to edit it. Entries without a date sit under the grid. Use **‹ ›** to change month.

## Printing

Press **Print** at the top and choose this month, all twelve months (one sheet each) and/or the whole year on one sheet. Sheets are US Letter, landscape. On paper every line is written out in full; anything that doesn't fit in its square is listed in the notes at the bottom of that month's sheet.

### Google Calendar

Open any line with a date and press **Add to Google Calendar ↗**. It opens Google Calendar with the event filled in: all-day for a day or range, one hour long if you gave it a time.

## Sharing

Pages are **private by default**. To share one, open it and press **Share**, type an email and pick:

- **Can edit:** add, change and delete lines, rename the page.
- **Can view:** read only.

If the person already has an account they get the page straight away. If not, the invite waits and turns into access the first time they sign in with that email. Each page is shared on its own, so people only ever see the pages you share with them.

| Who | Sees the page | Adds and edits lines | Renames | Shares, removes people, deletes the page |
|---|---|---|---|---|
| Owner | ✓ | ✓ | ✓ | ✓ |
| Can edit | ✓ | ✓ | ✓ | |
| Can view | ✓ | | | |
| Anyone else | | | | |

From **Share** the owner can change someone's access, remove them or cancel an invite. Everyone else sees **People** instead, where they can **Leave this page**.

Changes show up live on every open screen, no reloading needed.

## Run your own copy

Year pages is a React app on top of [Supabase](https://supabase.com) (database, sign-in, live updates), hosted on [Vercel](https://vercel.com). All the access rules live in the database itself, so they hold no matter what the front end does. Setup takes about 20 minutes.

### 1. Supabase

1. Create a free project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, run each file in [`supabase/migrations/`](supabase/migrations) in order (or use the Supabase CLI: `supabase link`, then `supabase db push`).
3. In **Authentication → URL Configuration**, set **Site URL** to your site's address (step 3) and add `http://localhost:5173` under **Redirect URLs**.
4. From **Project Settings → API Keys**, copy the project URL, the **publishable** key and, if you'll import pages, the **secret** key.

Email sign-in links work out of the box. Supabase's built-in mailer only sends a few emails an hour, so add your own SMTP under **Authentication → Emails** if lots of people will use it.

**Google sign-in (optional):** in [Google Cloud Console](https://console.cloud.google.com/apis/credentials) create an OAuth client (*Web application*) with the redirect URI `https://<your-project>.supabase.co/auth/v1/callback`, then turn on **Authentication → Sign In / Providers → Google** in Supabase and paste in the client ID and secret.

### 2. Run it locally

```bash
cp .env.example .env.local     # paste in the URL and keys
npm install
npm run dev                    # http://localhost:5173
```

**Bringing in existing pages:** write them as JSON in the format of [`scripts/seed.example.json`](scripts/seed.example.json) and save them under `private/`, which git ignores so personal data never gets committed. Sign in to the app once, then:

```bash
npm run import-seed -- you@example.com private/pages.json --dry-run
npm run import-seed -- you@example.com private/pages.json
```

Imported pages start private.

### 3. Deploy to Vercel

Either import the repo at [vercel.com/new](https://vercel.com/new) (it detects Vite) or, from this folder, run `npx vercel`. Add two environment variables, `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the publishable key), and deploy. **Never** give Vercel the secret key: it bypasses every access rule and is only for `scripts/`.

Then put the Vercel address in Supabase's **Site URL** (step 1.3).

## Development

```bash
npm test                 # shorthand parsing, month layout, calendar links
./scripts/test-db.sh     # migrations + access-rule checks on a local Postgres (set PGURL if needed)
npm run build            # type-check and build
```

| Path | What it is |
| --- | --- |
| `supabase/migrations/` | Tables, row level security, sharing and invite functions |
| `supabase/tests/` | A stand-in for Supabase's auth schema and the access-rule checks, for plain Postgres |
| `src/lib/` | Types, Supabase client, shorthand parsing, month grid layout |
| `src/hooks/data.ts` | Session, live pages and entries |
| `src/components/` | Year board, month view, print sheets, entry, day, page and sharing dialogs, sign-in |
| `scripts/` | JSON import and the database test runner |

Ideas and the roadmap (Google Calendar sync and more) are in [PLAN.md](PLAN.md).
