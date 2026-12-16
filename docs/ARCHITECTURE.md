# Architecture (v0.1.0)

- **Front end:** one static file `app/index.html` (vanilla JS, no build), `config.js` (public URL + publishable key), service worker (static files only, never records), manifest.
- **Two modes:** cloud (when `window.MPC_CONFIG` exists; shipped default) and single-device localStorage fallback.
- **Back end:** Supabase. Auth via GoTrue REST; data via PostgREST; no supabase-js.
- **Tables:** households, household_members, dogs, feeding_plans, care_events, event_corrections, audit_log. View: `care_log` (security_invoker).
- **Immutability:** events are never updated or deleted by clients. Void/Undo = `event_corrections` row.
- **Idempotency:** one `client_event_id` per submission; per-dog row id derived deterministically; inserts use `ignore-duplicates`.
- **Time:** server forces `created_at`; future `occurred_at` rejected; Eastern display with DST handling.
- **Authorization:** row-level security via `private.is_member/is_owner` (non-exposed schema); two intentional SECURITY DEFINER RPCs (`create_household`, `add_member_by_email`).
- **Storage:** private `dog-photos` bucket, path `<household_uuid>/file`, member-only policies (no UI yet).
