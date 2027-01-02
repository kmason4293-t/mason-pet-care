# Changelog

## 0.13.0 – meds and one-tap iPhone buttons
- New **Meds** button in Quick care (Given, Partly taken, Refused, Spit out). Each dog's Home card shows when meds were last given today.
- More → **One-tap buttons**: a private link for each caregiver, used by Apple Shortcuts to log "fed" or "meds" for one dog or all dogs without opening the app. The link can only add those entries. Turn it off any time.
- A meal already logged today, or meds logged in the last 30 minutes, is not saved twice by a button. The phone says so.
- A button saves a feeding as "Served", because it cannot know how much was eaten. Use Edit in History to add that.
- Fixed: lunch entries now keep their meal name after a reload.
- Database: `quick_links`, `my_quick_link`, `quick_log` (`supabase/upgrade-quick-buttons.sql`) and the `quick-log` web function.

## 0.12.0 – Snack button and edit history
- New **Snack** button in Quick care: Eggs, Apple, Berries, Carrots, Banana, Green beans, Pumpkin, Plain chicken, Peanut butter, Dog treat, or Other. It saves as a Feed entry with meal Snack, so it still counts toward the Home snack check and the care log. If a dog has the food on its Never give list, the app asks before saving.
- **Press and hold** an entry in History (or tap its **Edit** button) to change the food or outcome, meal, time or notes. The old entry stays in History crossed out and the corrected one is added, so nothing is lost. Not available to guests or while offline.
- Once you add a note or change the time, tapping an outcome only selects it. A **✓ Save** button appears so nothing is sent until you say you are ready. With no note or time change, one tap still saves as before. The edit sheet has **✓ Save changes**.
- No database change.

## 0.11.0 – archive dogs
- Edit profile → **Archive**. It asks first, then the dog leaves Home, Trends and the meal list. All past records stay in History (with the dog's name) and in backups. Nothing is deleted.
- More → **Archived dogs** has a "Bring back" button for each. The last active dog cannot be archived. Guests cannot archive.

## 0.10.0 – dog profiles
- More → **Edit profile** for each dog: name, breed, age, **Favorites** (toys, places, anything), **Foods they like**, **Foods they do not like**, and **Never give** (allergies or vet says no). Each is a short list of tags (up to 20, duplicates removed).
- Typing a food that is commonly listed as unsafe for dogs (grapes, chocolate, onion and similar) into "Foods they like" shows a heads-up. It never blocks saving. A few tap-to-add ideas are shown with a note to check with your vet. The app does not decide what is safe for any particular dog.
- Guests can see the profile chips (including Never give) but cannot edit them.
- Database: `dogs.favorites`, `food_likes`, `food_dislikes`, `food_avoid` with size limits (`supabase/upgrade-dog-profile.sql`, already applied to the hosted project).

## 0.9.0 – photo positioning and zoom
- More → **Adjust photo**: drag the picture or use the Zoom / left-right / up-down sliders, with a live preview. Reset puts it back. The framing is saved on the dog and applies everywhere the photo shows; the original photo is never cropped or changed. Uploading a new photo resets the framing.
- Database: `dogs.photo_x`, `photo_y` (0-100) and `photo_zoom` (1-3), with limits (`supabase/upgrade-photo-framing.sql`, already applied to the hosted project).

## 0.8.1 – expected snacks
- A dog can now have an expected Snack in More (Breakfast, Lunch, Dinner, Snack). The Home card is "Meals and snacks today" and counts a snack once one is logged. Gunner is set to breakfast, dinner and a snack; Willow and Huckleberry stay at one meal. Snacks you log for a dog without one set are still saved and just do not count toward the day.
- Database constraint widened (applied to the hosted project; `supabase/upgrade-dog-meals.sql` updated).

## 0.8.0 – meal routines
- More → each dog has **Meals each day**: Breakfast, Lunch, Dinner (tap to turn each on or off). The Home "Meals today" card, its ring and its checklist follow those choices, so the count is no longer fixed at 4. A dog with no meals set shows "no set meals".
- The Feed screen has a Lunch button next to Breakfast, Dinner and Snack, and picks a sensible default from the time of day and the dogs chosen. Snack never counts toward the day's meals.
- Shared by the household: both caregivers see the same routine. Guests see the Home card but cannot edit it.
- Database: `supabase/upgrade-dog-meals.sql` (already applied to the hosted project). Your dogs kept their previous setup: Gunner breakfast and dinner, Willow and Huckleberry breakfast.

## 0.7.0 – Accident quick action
- New **Accident** button in Quick care: Peed inside, Pooped inside, Vomited, Diarrhea, Peed and pooped inside, Other mess. Add a note for details. It saves in three taps like the others.
- Trends shows accidents per dog (count, last 7 days vs the 7 before, most common) and the vet summary includes them. No diagnosis or advice.
- Database: `supabase/upgrade-accident-activity.sql` (already applied to the hosted project) allows the new activity value.

## 0.6.2 – light mode by default
- More → Color theme has a Light / Auto / Dark switch. Light is the default, even when the phone itself is set to dark. Auto follows the phone. Saved on each phone (`mpc-mode`).

## 0.6.1
- Removed the gold picture frame. Dog photos keep the larger size, as rounded squares with a soft shadow.

## 0.6.0 – vibrant, more polished look
- All eight themes are more saturated (colored page background, stronger buttons and highlights). Every button and banner uses text that meets WCAG AA contrast (4.5:1 or better), checked by calculation. Dog colors are also brighter (green, violet, amber) and every entry still names its dog, so color is never the only cue.
- Serif headings, softer card shadows, and a themed header banner with a paw-print pattern on Home.
- Dog photos sit in gold arch picture frames. The frames are the dog selector on Home, and appear on the dog profiles in More. Dogs without a photo show their emoji in the same frame.

## 0.5.2 – clearer meals card
- The Home card is now "Meals today", reads "1 of 4 meals served" and lists each dog with a checkbox per meal (Gunner: breakfast, dinner; Willow: breakfast; Huckleberry: breakfast). "Served" means the food was put down, not that it was all eaten.

## 0.5.1 – pastel and pink themes
- Four more themes in More → Color theme: Blush (soft pink), Rose (deeper pink), Mint and Lilac. Pastel backgrounds and highlights; button colors are kept dark enough for white text to stay readable.

## 0.5.0 – color themes
- More → Color theme: Forest (the original), Ocean, Sunset, Plum, Blush, Rose, Mint or Lilac. Changes the buttons, highlights, background and phone toolbar color, in light and dark mode. Saved on that phone only (`mpc-theme`, no personal data); each person picks their own. Dog colors stay the same so each dog is always recognizable.

## 0.4.2 – easier-to-read History
- Each entry shows an emoji for the task (🥣 feed, 💧 water, 🌳 bathroom, 🦮 walk, and so on) on a tile in the dog's color, and the whole row is tinted and edged in that color. The dog's name is bold underneath.
- A legend at the top shows each dog's photo or emoji and color. Entries are grouped under Today, Yesterday and dated headings, so the date is no longer repeated on every row. Void is a smaller button.

## 0.4.1 – photo picker fix
- Photos for Willow and Huckleberry never reached the server: the picker only allowed JPEG, PNG and WebP and silently turned away other phone formats (for example HEIC) or files with no type. It now accepts any image the phone can open, converts it to JPEG on the phone, and says exactly why if the phone cannot open one.

## 0.4.0 – offline entry queue
- If the phone has no signal, a feeding, walk, day check and so on is **saved on the phone** and sent automatically when it is back online (also on "Send now"). Entries show "waiting to send"; a banner counts them.
- Safe to resend: every entry has a fixed id, so a lost reply or a retry never makes a duplicate. The server still stamps its own time; the time you chose (or "now" when you tapped) is kept.
- An entry the server refuses (for example a phone clock set in the future) is shown as "not accepted" with the reason, with Try again or Discard. It never blocks the others.
- Undo or Void on an entry that has not been sent just removes it from the phone.
- Opening the app with no signal works after at least one earlier online load on that phone: dog names and the waiting entries are kept; the app says it cannot reach the server.
- Signing out with unsent entries asks first (two taps), then clears them. Another person signing in on the same phone cannot see or send them.
- Still needs a connection: voids of sent entries, dog edits, photos, guest codes, household actions.
- The phone now keeps `mpc-queue` (unsent entries) and `mpc-cache` (dog ids, names, ages, breeds, weights only: no notes, photos, records or tokens).
- Tests: cloud suite 79 (mock), new real-Chromium offline run 13 (service worker, offline reload, reconnect).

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
