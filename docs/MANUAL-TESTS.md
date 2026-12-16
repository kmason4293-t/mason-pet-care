# Manual tests (not yet run — need real devices and the hosted site)

1. Sign-in: create account, sign out, sign in, wrong password shows an error.
2. Forgot password: email arrives, link opens app, new password works, token removed from the URL.
3. Household: Kaleb creates it, adds Leah by email; Leah sees the same dogs.
4. Two phones at once: log on one, the other shows it within ~30 s (or on reopen).
5. Log Feed for one dog in 3 taps; Undo within 6 s removes it.
6. Duplicate-meal warning appears on a second same-meal entry; "Add extra feeding" saves.
7. Backdate an entry; history shows the chosen time and the entry time.
8. Void an entry; it shows struck through on both phones.
9. Airplane mode: offline banner shown; save fails with a clear message and nothing is lost silently.
10. iPhone: Share → Add to Home Screen; launches full-screen; icon correct.
11. Android: Install app prompt; launches.
12. Download records (CSV); opens in Google Sheets/Excel correctly.
13. Supabase Table Editor → `care_log` shows the records with Eastern times.
14. Outsider test: a third account without a household sees no data.
15. Screen reader (VoiceOver/TalkBack) can complete a feeding log.
16. Guest: owner makes a code; on another phone tap "Have a guest code?", enter name + code; log a feed; owner sees it under the guest's name.
17. Guest cannot see Void, dog editing, downloads or household settings; History shows only the last 2 days.
18. Owner taps End all guest access (twice); the guest's phone shows "guest access has ended" within ~30 s; the old code is refused.
19. Wrong or expired code shows a clear message and leaves nothing signed in.
20. Photos: More → Add a photo on an iPhone (camera and library), on Android; the picture appears on Home and More; Leah sees it on her phone; Replace and Remove work; a guest sees the emoji.
21. Photo of a large/HEIC picture from the iPhone camera uploads (the app asks for JPEG/PNG/WebP, so iOS converts).
22. Tap Good/Okay/Bad under "How was today?" for each dog; change one; Undo within 6 seconds; check Trends the next day.
23. Log Behavior entries for Willow at different times of day (use "change the time" for earlier ones) and confirm the time-of-day bars and the "most unusual behavior" sentence make sense.
24. Log Mobility entries for Huckleberry; check weekly counts.
25. Trends → Copy summary, paste into Notes; readable and correct.
26. Layout on the smallest and largest phones you own; dark mode.


## Offline queue (v0.4.0) – on a real phone
1. Open the app online once, then turn on airplane mode. Log a feeding for one dog. Expect "saved on this phone", a banner "1 entry is waiting to send", and the row marked waiting.
2. Close the app fully and reopen it in airplane mode. Expect the dogs, the waiting entry, and the "can't reach the server" notice.
3. Log a second entry, then turn airplane mode off with the app open. Expect both to send within about 30 seconds (or tap Send now) and the banner to disappear. Check the other phone shows exactly one of each.
4. Log offline, reconnect on a weak signal, repeat Send now. Expect no duplicates.
5. Sign out with a waiting entry. Expect a confirm. Choose to cancel, then reconnect and let it send before signing out.
6. Set the phone clock a day ahead, log offline, reconnect. Expect "not accepted" with a clock message and Discard working. Reset the clock.
7. On a second account on the same phone, confirm the first person's waiting entries are not shown.
