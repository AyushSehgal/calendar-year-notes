#!/usr/bin/env node
// Imports pages from JSON files into Supabase, owned by one account.
//
//   npm run import-seed -- you@example.com private/pages.json             (imports the files given)
//   npm run import-seed -- you@example.com private/pages.json --dry-run   (shows what it would do)
//
// See scripts/seed.example.json for the format. Keep real data in private/
// (git-ignored) so it never ends up in the repo.
//
// Sign in to the app once with that email first, so the account exists.
// Needs VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local. The
// service role key bypasses all access rules: keep it out of git and Vercel.

import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const args = process.argv.slice(2)
const email = args.find((a) => a.includes('@'))?.toLowerCase()
const dryRun = args.includes('--dry-run')
const files = args.filter((a) => a.endsWith('.json'))
const url = process.env.VITE_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!email || !files.length) exit('Usage: npm run import-seed -- you@example.com <file.json>... [--dry-run]')
if (!url || !key) exit('Set VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local')

const db = createClient(url, key, { auth: { persistSession: false } })
const pages = files.flatMap((f) => JSON.parse(readFileSync(f, 'utf8')).pages)

const { data: owner, error: ownerErr } = await db.from('profiles').select('id').eq('email', email).maybeSingle()
if (ownerErr) exit(ownerErr.message)
if (!owner) exit(`No account for ${email} yet. Sign in to the app once with it, then run this again.`)

for (const page of pages) {
  const { data: existing } = await db.from('pages').select('id').eq('owner_id', owner.id).eq('name', page.name).eq('year', page.year)
  if (existing?.length) {
    console.log(`skip  ${page.name} ${page.year} (already there)`)
    continue
  }
  console.log(`${dryRun ? 'would add' : 'add'}  ${page.name} ${page.year}: ${page.items.length} entries${page.private ? ', private' : ''}`)
  if (dryRun) continue

  const { data: created, error } = await db.from('pages').insert({ name: page.name, year: page.year, owner_id: owner.id }).select('id').single()
  if (error) exit(error.message)
  const rows = page.items.map((i, n) => ({
    month: i.month,
    day: i.day ?? null,
    end_day: i.end_day ?? null,
    time: i.time ?? null,
    // older files kept a value and confidence apart; they're plain text now
    text: [i.text, i.value && `(${i.value})`, i.score != null && `${i.score}/10`].filter(Boolean).join(' '),
    color: i.color ?? 'blue',
    page_id: created.id,
    created_by: owner.id,
    // keep the file's order for undated entries
    created_at: new Date(Date.UTC(2026, 11, 19, 0, 0, n)).toISOString(),
  }))
  const { error: itemsErr } = await db.from('items').insert(rows)
  if (itemsErr) exit(itemsErr.message)
}
console.log(dryRun ? 'Dry run: nothing written.' : 'Done. Open the app and use Share on a page to invite people.')

function exit(msg) {
  console.error(msg)
  process.exit(1)
}
