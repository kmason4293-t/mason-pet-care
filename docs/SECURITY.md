# Security (v0.2.0)

## Controls
- RLS on every table; membership checks in a private schema; outsiders see nothing, signed-out users are refused.
- Server-forced timestamps, future-event rejection, cross-household FK protection, input length limits, owner-only member/dog management, audit log.
- Only the publishable key is in the frontend; secret scanner test blocks leaks. CSP limits connections to one named Supabase host.
- CSV export neutralizes formula injection. In cloud mode the phone keeps only (a) unsent entries (`mpc-queue`: dog id, activity, outcome, note, time, your user id) and (b) a minimal dog list (`mpc-cache`: ids, names, ages, breeds, weights; no notes, photos, records or tokens). Both are removed on sign-out (two-tap confirm if entries are unsent), and another user on the same phone cannot see or send them. The server revalidates every queued entry under row-level security when it is sent.
- Private photo bucket: 5 MB, image types only, member-only.

## Results actually run
- Local Postgres RLS suite: 45/45. App security: 14/14. Secrets: 9/9.
- Hosted project attack test (rolled back): 47/47; `care_log` view 7/7; insert/correction rules 6/6.
- Supabase advisors: 2 WARN, both intentional (the two RPCs, which check membership/ownership inside).

## Photos (v0.3.0)
- Private bucket, 5 MB and image types only, folder per household; members only (guests excluded). Local DB tests cover read/upload/delete by member, outsider, guest and signed-out; live database checks (rolled back) passed 9 of 9 that Supabase allows from SQL. Supabase blocks direct SQL deletes on storage for everyone, so delete is only possible through its Storage API, which applies the same policy.
- The app re-encodes every photo in the browser (strips EXIF/location), only requests paths that match `<household uuid>/<file>`, and loads images as blobs with the user's own token. The page's content policy allows `blob:` images only for this.
- Wellbeing entries reuse existing event types (Comfort, Behavior, Mobility) so they inherit all event protections (immutable, server timestamps, household isolation).

## Guest access (v0.2.0)
- Local DB suite 90/90 (45 guest-related checks added); hosted attack test 40/40 (rolled back). Tests caught one real bug: guests were counted as full members until `is_member` was redefined.
- Guests: cannot read other households, edit/add dogs, void others' entries, read audit log, upload photos, create households, add members, create codes, or end access.
- Advisor: the 4 new RPCs join the intentional SECURITY DEFINER warnings (each checks ownership or guest status inside). `guest_codes` shows an INFO "RLS enabled, no policy": intentional, nothing but the RPCs can touch it.
- Supabase advisor also notes leaked-password protection is off (dashboard setting).

## One-tap buttons (v0.13.0)
- Each caregiver can create one 256-bit-style random link (two v4 UUIDs). It is a bearer key: whoever has it can add "fed" and "meds" entries as that person, up to 40 an hour. It cannot list, change or delete records. Its reply reveals dog names and whether that meal (today) or meds (last 30 minutes) is already logged.
- Only POST saves, so link previews do nothing. Turning it off deletes the token; removing a caregiver does too. `quick_links` has no policies on purpose; only the two functions touch it, and `quick_log` is callable by the service role only.

## Open items
- CSP allows `'unsafe-inline'` scripts. `frame-ancestors` cannot be set via meta tag (needs host headers).
- Auth settings (sign-up lockdown, redirect URLs, email confirmation) are dashboard steps — see DEPLOYMENT.md.
- Live front-end ↔ Supabase path untested from the sandbox.
