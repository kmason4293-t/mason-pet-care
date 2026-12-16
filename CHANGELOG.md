# Changelog

## 0.3.0 – dog photos and wellbeing tracking
- **Dog photos:** More → each dog → Add a photo. Photos are resized to 800 px JPEG on the phone (hidden camera data such as location is removed), stored in the private bucket under the household's folder, and shown only to owners and caregivers through their own sign-in. Replace or remove at any time; old files are deleted. Cloud mode only. Guests see the emoji.
- **How was today?** One-tap Good / Okay / Bad per dog on Home (for Gunner's good and bad days). Also available as the Day check quick action.
- **Behavior** quick action (for Willow): Restless or pacing, Confused or lost, Staring or stuck in a corner, Anxious or clingy, Barking or whining, Awake at night, Seems normal.
- **Mobility** quick action (for Huckleberry): Moving well, Stiff, Slow to get up, Struggling on stairs or jumps, Yelped or seemed in pain, Slipped or fell, Would not get up.
- **Trends tab:** per dog, a day-by-day strip of day checks with last-7 vs previous-7 counts; behavior counts by time of day (shows when evenings are hardest); mobility struggle counts by week; 14/30/90-day range; a plain-text summary to copy for the vet. Observations only: no diagnosis, no judgement of quality of life, no medication content.
- Guests can use the day check and quick actions but do not get Trends.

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
