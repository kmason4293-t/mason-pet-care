# Changelog

## 0.2.0 – guest access
- Guest codes: the owner creates a short code (1 to 30 days) in More. A sitter or visitor enters a name and the code on the sign-in screen. No email or password.
- Guests can log care and see the last 48 hours. They cannot void others' entries, edit dogs, download records, see the audit log, upload photos, or manage the household. They can Undo their own entry.
- Owner can see who has guest access and end it all at once; ended or expired access stops working immediately and old codes cannot be reused. Guest entries stay in the history under the guest's name.
- Database: `supabase/upgrade-guest-access.sql` (already applied to the hosted project). Codes are stored only as hashes.
- Security fix found by tests during this work: the membership helper counted guests as full members until redefined.
- Needs the Supabase setting "Allow anonymous sign-ins" (see docs/DEPLOYMENT.md).

## 0.1.0 – first household release
- Cloud mode on Supabase (auth, shared household data, RLS, audit log, private photo bucket). Single-device local mode remains as fallback when `config.js` is absent.
- 3-tap logging, duplicate-meal warning, per-dog outcomes, backdating with DST handling, Undo, Void.
- Idempotent saves (retry after a lost response cannot duplicate).
- CSV export (formula-injection safe), JSON backup/restore (local mode), 14-day backup nudge.
- `care_log` read-only view for spreadsheet-style viewing.
- PWA: manifest, icons, service worker that never caches records.
- Removed unfinished Health and Supplies tabs.
- Fixed: `history` function shadowed `window.history` (left recovery tokens in URL).
- Security: private helper schema, server-forced timestamps, future-event rejection, cross-household FK checks, input limits, owner-only member and dog management, single-host CSP.
