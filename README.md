# Mason Pet Care

A mobile-first care log for our senior dogs (Gunner, Willow, Huckleberry). Record a feeding, water, bathroom break or walk in three taps. Both caregivers see the same history, with who and when.

**Version 0.4.0 (household release, guest access, photos, wellbeing trends, offline entry queue).** See `docs/LIMITATIONS.md` for what it does not do yet.

## What it does
- Feed / Water / Bathroom / Walk quick actions, one or several dogs, outcome chips that save immediately, 6-second Undo.
- Duplicate-meal warning (with "Add extra feeding").
- Backdating (Eastern time) via "Add a note or change the time".
- History with two-tap Void (entries are never deleted; a correction row is added).
- Household sign-in (email + password, password reset), two members, shared data via Supabase.
- CSV download and JSON backup. Installable to the home screen (PWA).
- Dog photos (private), one-tap Good/Okay/Bad day, Behavior and Mobility logging, and a Trends tab with a vet summary.
- Guest access: owner creates a time-limited code; sitters log care with no account (last 48 hours only).
- Server stamps every record's entry time; clients cannot forge it.

## Layout
- `app/` the static site (`index.html`, `config.js`, `sw.js`, manifest, icons). No build step.
- `supabase/schema.sql`, `supabase/storage.sql` database, row-level security, private photo bucket.
- `tests/` automated tests. `docs/` architecture, security, QA, deployment, manual tests, limitations.

## Run the tests
```
npm install
npm test               # phase1, qa, cloud (mock), rls (local Postgres), app-security, secrets
npm run test:browser   # optional, needs Playwright + Chromium
```

## Deploy
Follow `docs/DEPLOYMENT.md`. Then run `docs/MANUAL-TESTS.md` on real phones.

## Seeing what we track
- App: History tab, and More → Download records (CSV) for Sheets/Excel.
- Supabase dashboard → Table Editor → `care_log` (read-only, spreadsheet-style, filterable; has an Export CSV button).

## Secrets
Only the public publishable key is in `app/config.js`. Never commit service-role/secret keys; `.env` is git-ignored and `tests/secrets.test.js` scans for leaks. `.env.example` is for future tooling only; the app does not read it.
