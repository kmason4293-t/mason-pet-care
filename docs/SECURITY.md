# Security (v0.1.0)

## Controls
- RLS on every table; membership checks in a private schema; outsiders see nothing, signed-out users are refused.
- Server-forced timestamps, future-event rejection, cross-household FK protection, input length limits, owner-only member/dog management, audit log.
- Only the publishable key is in the frontend; secret scanner test blocks leaks. CSP limits connections to one named Supabase host.
- CSV export neutralizes formula injection. Household data is never written to device storage in cloud mode.
- Private photo bucket: 5 MB, image types only, member-only.

## Results actually run
- Local Postgres RLS suite: 45/45. App security: 14/14. Secrets: 9/9.
- Hosted project attack test (rolled back): 47/47; `care_log` view 7/7; insert/correction rules 6/6.
- Supabase advisors: 2 WARN, both intentional (the two RPCs, which check membership/ownership inside).

## Open items
- CSP allows `'unsafe-inline'` scripts. `frame-ancestors` cannot be set via meta tag (needs host headers).
- Auth settings (sign-up lockdown, redirect URLs, email confirmation) are dashboard steps — see DEPLOYMENT.md.
- Live front-end ↔ Supabase path untested from the sandbox.
