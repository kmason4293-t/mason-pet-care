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
20. Layout on the smallest and largest phones you own; dark mode.
