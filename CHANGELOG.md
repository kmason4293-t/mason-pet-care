# Changelog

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
