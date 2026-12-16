# Deployment checklist

Supabase project: `mason-pet-care` (ref `dntwmdfgaevqrdqghbqt`, us-east-1, Free plan). Schema, storage policies, indexes and `care_log` are already applied.

## 1. Host the site
- [ ] Put `app/` on GitHub Pages or Cloudflare Pages (both free).
- [ ] Decide on privacy: GitHub Pages sites are public even from private repos, and the default dog names/weights are in the page source. Cloudflare Pages with Access, or accepting this, is your call.
- [ ] GitHub Pages ignores `app/_headers`; Cloudflare/Netlify honor it.
- [ ] Open the URL once and confirm the sign-in screen appears (not an error).

## 2. Supabase dashboard (cannot be done from code)
- [ ] Authentication → URL Configuration: Site URL = hosted URL; add it to Redirect URLs (password reset needs this).
- [ ] Decide email confirmation (on = safer; confirm emails arrive).
- [ ] Kaleb and Leah each create an account.
- [ ] Authentication → disable new sign-ups afterward.
- [ ] Kaleb signs in → creates the household (seeds 3 dogs) → More → Household → add Leah by email.

## 2b. Guest access (optional, one switch)
- [ ] Supabase → Authentication → Sign In / Providers → turn on **Allow anonymous sign-ins** (guests use these behind the scenes).
- [ ] If you also switch off new sign-ups, test guest entry afterward. Some Supabase versions block anonymous sign-ins when sign-ups are off. If guests then fail, leave sign-ups on: strangers who register still see nothing, because every table requires household membership.
- [ ] Optional: Authentication → turn on leaked-password protection if your plan offers it.
- [ ] Owner: More → Guest access → Create guest code, give the guest the code and the app address. Use "End all guest access" afterward.

## 3. Ongoing
- [ ] Free plan has no automatic backups: download CSV/JSON regularly (More).
- [ ] Free projects pause after about a week of inactivity; open the app to keep it alive.
- [ ] If the Supabase project changes, update both `app/config.js` and the `connect-src` host in the CSP meta tag in `app/index.html` (a test checks they match).

## 4. Before relying on it
- [ ] Run `docs/MANUAL-TESTS.md`.
