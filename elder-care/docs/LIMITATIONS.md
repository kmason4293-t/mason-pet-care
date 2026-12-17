# Limitations and manual tests (v0.1.0, email login + family PIN)

## Known limitations
- **Password recovery** uses Supabase's standard email flow, which this app does not have a screen for yet. Forgotten passwords are reset from the Supabase dashboard for now. The PIN cannot be recovered either, but any family member in family mode can change it (set a new one before you lose track of it).
- **Email confirmation.** Depending on the Supabase project settings, new logins must click an emailed link before signing in. The free plan limits how many such emails are sent per hour.
- **No offline mode.** Every tick and entry needs a connection. If the internet is down, nothing is saved and the app says so. Use the paper sheets and enter it afterward (entries can be backdated by the family in a later version; today they are dated when saved).
- **Free-plan database.** The free Supabase plan pauses a project after a week of no use and has no automatic backups. Keep using the app weekly, and consider exporting records periodically (not built yet).
- **The PIN is a convenience lock, not strong security.** It is stored salted and hashed and tried only on the server, but a 4-digit PIN has few combinations. The 15-minute lockout after 5 tries limits guessing. Use 6 or more digits if you can. Only signed-in members can try it at all.
- **Join codes:** a code can be used by anyone who has it until it expires or is used up (up to 5 active). Make codes short-lived for temporary helpers (7 or 30 days) and use "Remove everyone who joined with a code" in Family if a code is shared widely.
- **No notifications.** Concerns are not texted or emailed to the family yet. Caregivers must also notify the agency and family as the care plan says.
- **Entries are not editable.** A wrong entry is voided (family only) and re-entered.
- **No export or print view yet.**
- **Time zone** is fixed to Eastern.
- **Medication** is deliberately not tracked beyond a checkbox on the checklist.

## Manual tests to do before relying on it
1. On your phone: create a login, choose Start a new care log, set the person, your name and a PIN. Confirm any email confirmation arrives.
2. Family → Make a join code → Send invite link. On the iPad open the link, create a login, enter a first name. Confirm it opens in caregiver mode with no Family or Trends tab.
3. On the iPad: tick a task, record a meal, a fluid amount and a weight. Confirm each appears in Log with the caregiver name.
4. Tap Switch, enter a second name, record something. Confirm the new name is on it and the earlier one kept its name.
5. Tap 🔒 Family, enter a wrong PIN, then the right one. Confirm Trends and Family appear. Tap the chip to lock again.
6. In family mode: add a reference item, add a Tuesday-only task, void an entry.
7. Remove everyone who joined with a code. Confirm the iPad shows the join screen again.
8. Add to Home Screen on the iPad (Share → Add to Home Screen) and confirm it opens full-screen.
9. Turn off Wi-Fi on the iPad and tick a task. Confirm you get a clear "No connection" message.
