# Known limitations (v0.4.0)

**Testing**
- The live app ↔ Supabase path was NOT tested end to end; the sandbox could not reach the project. The front end was tested against a mock server; the database was tested directly on the hosted project (rolled back, no data left).
- Not tested: real iPhone/Android, screen readers, PWA install, email confirmation/reset emails, dashboard Auth settings.

**Not built yet**
- Health tracking, medications (none are pre-loaded; no doses invented), schedules, inventory, vet reports, memory journal, photo UI, calendar, add/remove-dog UI.
- Live Google Sheets sync (use `care_log` or CSV).

**Offline queue (v0.4.0)**
- Tested against the mock server, jsdom and real Chromium with the network switched off. NOT yet tested on a real phone, a real weak signal, or against the live project.
- Only new care entries queue. Voids of sent entries, dog edits, photos, guest codes and household actions need a connection and say so.
- The first offline start needs one earlier online load on that phone.
- iPhones give no background sync: waiting entries send when the app is open and the phone reconnects, or when you tap Send now. Do not assume they sent while the app was closed.
- Unsent entries live only on that phone until sent. Clearing browser data, or signing out and choosing to discard, loses them. Another phone cannot see them.
- A wrong phone clock can push an entry dated in the future; the server refuses it and it is shown as "not accepted".
- Limit of 500 waiting entries. If a user never signs back in, their entries stay on that phone, unsent.

**Photos and trends (v0.3.0)**
- Photo upload and display were tested against the mock server, the database rules (local and live) and a real browser for the resize step; not yet with the live Storage service end to end or on a real phone camera.
- Photos need the signed-in session, so they appear a moment after the page loads, and are not available offline.
- Trends counts only what is logged. Days nobody rated show as blank, not good or bad. Patterns appear after about three entries.
- Behavior and mobility outcome lists are fixed. "Other" with free text is available but is not summarized in Trends beyond its label.
- No reminders or push notifications yet.

**Guest access**
- Needs "Allow anonymous sign-ins" turned on in Supabase. Not tested live end to end (sandbox cannot reach the project); database rules were tested live (40/40, rolled back) and the app against a mock.
- A code works for anyone who has it until it expires or you end access. Codes are 12 hex characters (about 48 bits) and rely on Supabase's sign-in rate limits against guessing.
- Guests who leave and return on the same phone stay signed in until the code's expiry. Each guest session is a separate anonymous account left in Supabase afterward.
- Guests can read dog care notes and the members' display names.

**Constraints**
- CSP still allows inline script (single-file app).
- Invites work only for people who already have an account.
- Free tier: no automatic backups, pauses when inactive.
- Dog ages are approximate (from birth year).
- The Phase 1 tests in `tests/` for local mode still exercise the fallback path only.
