# Architecture (v0.2.0)

- **Front end:** one static file `app/index.html` (vanilla JS, no build), `config.js` (public URL + publishable key), service worker (static files only, never records), manifest.
- **Two modes:** cloud (when `window.MPC_CONFIG` exists; shipped default) and single-device localStorage fallback.
- **Back end:** Supabase. Auth via GoTrue REST; data via PostgREST; no supabase-js.
- **Tables:** households, household_members, dogs, feeding_plans, care_events, event_corrections, audit_log. View: `care_log` (security_invoker).
- **Immutability:** events are never updated or deleted by clients. Void/Undo = `event_corrections` row.
- **Idempotency:** one `client_event_id` per submission; per-dog row id derived deterministically; inserts use `ignore-duplicates`.
- **Time:** server forces `created_at`; future `occurred_at` rejected; Eastern display with DST handling.
- **Authorization:** row-level security via `private.is_member/is_owner` (non-exposed schema); two intentional SECURITY DEFINER RPCs (`create_household`, `add_member_by_email`).
- **Photos:** `dogs.photo_path`; upload via Storage REST with the user's token; client resize in `prepPhoto`; displayed via blob URLs cached in memory and revoked on sign-out.
- **Wellbeing tracking:** activities `Comfort` (shown as "Day check"), `Behavior`, `Mobility` use the normal event pipeline. The Trends tab is computed in the browser from loaded events (DST-safe calendar maths, Eastern hours).
- **Guests:** `household_members.role='guest'` with `expires_at`. Anonymous Supabase session + `redeem_guest_code(code,name)`. `private.is_member` = owner/caregiver only; `private.is_guest` = unexpired guest. Guests: read dogs/members, read events from last 48 h, insert own events, undo own entries. Codes in `guest_codes` (hash only, no API access). RPCs: `create_guest_code`, `redeem_guest_code`, `guest_status`, `end_guest_access`.
- **Storage:** private `dog-photos` bucket, path `<household_uuid>/file`, member-only policies (no UI yet).
