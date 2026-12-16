# QA (v0.2.0)

## Automated, actually run (all passing)
| Suite | Result |
|---|---|
| phase1 (local mode) | 8 PASS |
| qa | 45/45 |
| tracking (Day check, Behavior, Mobility, Trends) | 17/17 |
| cloud front end vs mock server | 79/79 |
| real Chromium offline run (service worker, offline reload, reconnect) | 13/13 |
| rls (local Postgres) | 95/95 |
| app-security | 14/14 |
| secrets | 9/9 |
| browser layout (Chromium; 320/390/768/1280 px, light+dark) | 158/158 (incl. sign-in, guest, Home day check and Trends screens): no horizontal scroll, controls ≥44px, AA contrast, no JS errors |
| photo preparation in Chromium (resize, JPEG, no EXIF, white background) | 8/8 |

## Not run
See `docs/MANUAL-TESTS.md` and `docs/LIMITATIONS.md`.

## Bugs found and fixed during QA
Duplicate on lost-response retry, false duplicate warning, DST/backdating errors, weight cleared to 0, 320px layout, `history` name shadowing `window.history`.
