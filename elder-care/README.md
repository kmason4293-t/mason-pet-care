# Family Care Log

A phone and iPad app for family and paid caregivers who look after an older person at home. It replaces the paper daily record and the kitchen legal pad: a tick-off checklist, quick meal, fluid and weight entries, notes for the next shift, and a reference page with contacts and where things are kept.

It is separate from Mason Pet Care. It has its own database project and shares no data with the pet app.

## Two modes
- **Caregiver mode.** A caregiver's iPad or phone is set up once with a device code and a first name. After that the app opens straight to the checklist. Caregivers can read the reference pages, tick tasks, and add log entries (meals, fluids, weight, well-being, visitors, concerns, notes). They see the last 48 hours of entries. They cannot edit the checklist, reference pages, contacts or settings, and cannot void entries.
- **Family mode.** Tap 🔒 Family and enter the family PIN. For 30 minutes (renewed while in use) the device can edit everything, void entries, and see trends. The phone that started the care log is always in family mode and never asks for the PIN, so use your own phone for that, not the caregivers' iPad.

All of this is enforced by the database, not just hidden on screen (see `tests/rls.test.js`). The PIN is checked on the server and locks for 15 minutes after 5 wrong tries.

## What it records
Checklist ticks (done, declined, not done, N/A, with an optional note), meals as 0/25/50/75/100% eaten, fluids in cups, snacks, weight, well-being, activities, visitors, concerns, "family or agency notified", and next-shift notes. Entries cannot be edited. Family can void one, and the voided entry stays visible. Every checklist change and edit is kept in an audit log. Names on entries are the name on the device at that moment, so several caregivers can share one iPad (tap Switch).

## What it does not do
- It does not hold medication names, doses or schedules. A "medication given per the authorized plan" tick is only a checkmark. Medication records stay with the agency.
- It does not diagnose or say what a weight change means. It shows the change and, if the family set a limit with the doctor, says it is over that limit.
- It does not work offline. With no connection nothing is saved and the app says so. Keep paper handy for outages. See `docs/LIMITATIONS.md`.

## Setting up your own copy
1. Create a free Supabase project and run `supabase/schema.sql` (SQL editor).
2. In Supabase **Authentication → Sign In / Providers**, turn on **Allow anonymous sign-ins**. Everyone uses it: there are no emails or passwords in the app.
3. Put the project URL and the publishable key in `app/config.js` (never a secret key) and the URL in the `connect-src` of the CSP meta tag in `app/index.html`.
4. Publish the `app` folder (GitHub Pages works). Open it on your own phone, tap **Starting fresh? Set up a new care log**, then enter their first name, yours and a PIN.
5. Family → **Make a device code** → **Send invite link**. Open the link on the caregiver's iPad (or any family phone) and type a first name. That's the whole login.

No personal details belong in this repository. Contacts, the household directory and the schedule live only in the database, behind the sign-in.

## Tests
`npm run test:care` runs 65 database-rule checks on real Postgres (PGlite) and 30 app tests that drive the real app against that same database. `npm run test:care:browser` checks every screen in Chromium at 320 px to desktop width, light and dark, for sideways scrolling, tap-target size and script errors.
