# Our Calendar

Private calendar for bills, card payoff, events and lists for the two of us. Served at `/cards/`; signs in with Mason Pet Care accounts.

- `app/`: the app (one static file, no build).
- `supabase/schema.sql`, `supabase/reminders.sql`, `supabase/rates.sql`, `supabase/planner.sql`, `supabase/money.sql`, `supabase/event-reminders.sql`, `supabase/purchases.sql`, `supabase/scores.sql`, `supabase/costco.sql`, `supabase/grocery-prices.sql`, `supabase/subscriptions.sql`, `supabase/money-in.sql`, `supabase/loans.sql`: database setup, run in that order after the pet app's schema. Access is the `card_people` list, not pet app membership.
- `supabase/functions/bill-feed/`: reminder calendar link. Deployed with JWT checks off because calendar apps cannot sign in; the random token is the key. Never sends amounts.
- Tests: `node cards/tests/rls.test.js`, `node cards/tests/app.browser.js`.
- `app/scan.js` reads bank screenshots on the device; `app/ocr/` is tesseract.js 7 (Apache-2.0), self-hosted so pictures never leave the phone. Never commit a real bank screenshot; tests draw made-up ones.
- `app/prices.js` holds ballpark grocery prices (BLS U.S. averages, November 2026, times a usual package size, plus rough guesses). Refresh once or twice a year.
