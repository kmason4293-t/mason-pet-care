# Limitations and manual tests (v0.1.0)

## Known limitations
- **No accounts, so no password recovery.** The phone that started the care log is the family's main device. If it is lost, any other set-up device can still reach family mode with the PIN (and can make new codes and change the PIN). If every device is lost there is no way back in, so set up a second family phone: invite it with a code and keep the PIN written down somewhere safe.
- **No offline mode.** Every tick and entry needs a connection. If the internet is down, nothing is saved and the app says so. Use the paper sheets and enter it afterward (entries can be backdated by the family in a later version; today they are dated when saved).
- **Free-plan database.** The free Supabase plan pauses a project after a week of no use and has no automatic backups. Keep using the app weekly, and consider exporting records periodically (not built yet).
- **The PIN is a convenience lock, not strong security.** It is stored salted and hashed and tried only on the server, but a 4-digit PIN has few combinations. The 15-minute lockout after 5 tries limits guessing. Use 6 or more digits if you can. The real protection is that only a device with a valid code can try the PIN at all, and ending caregiver access cuts every device off.
- **Caregiver devices:** a code can be used by anyone who has it until it expires. Make codes short-lived for temporary helpers (7 or 30 days) and end access from Family if a code is shared widely.
- **No notifications.** Concerns are not texted or emailed to the family yet. Caregivers must also notify the agency and family as the care plan says.
- **Entries are not editable.** A wrong entry is voided (family only) and re-entered.
- **No export or print view yet.**
- **Time zone** is fixed to Eastern.
- **Medication** is deliberately not tracked beyond a checkbox on the checklist.

## Manual tests to do before relying on it
1. On your phone, tap "Starting fresh?", then set the person, your name and a PIN.
2. Family → Make a device code → Send invite link. Open the link on the iPad and type a first name. Confirm it opens in caregiver mode with no Family or Trends tab.
3. On the iPad: tick a task, record a meal, a fluid amount and a weight. Confirm each appears in Log with the caregiver name.
4. Tap Switch, enter a second name, record something. Confirm the new name is on it and the earlier one kept its name.
5. Tap 🔒 Family, enter a wrong PIN, then the right one. Confirm Trends and Family appear and a lock chip is shown. Tap it to lock again.
6. In family mode: add a reference item, add a Tuesday-only task, void an entry.
7. On your own phone, confirm you are in family mode with no PIN asked.
8. End all caregiver access. Confirm the iPad goes back to the set-up screen.
9. Add to Home Screen on the iPad (Share → Add to Home Screen) and confirm it opens full-screen.
10. Turn off Wi-Fi on the iPad and tick a task. Confirm you get a clear "No connection" message.
