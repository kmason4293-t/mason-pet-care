# QA (v0.2.0)

## Automated, actually run (all passing)
| Suite | Result |
|---|---|
| phase1 (local mode) | 8 PASS |
| qa | 45/45 |
| cloud front end vs mock server | 42/42 |
| rls (local Postgres) | 90/90 |
| app-security | 14/14 |
| secrets | 9/9 |
| browser layout (Chromium; 320/390/768/1280 px, light+dark) | 98/98 (incl. sign-in and guest screens): no horizontal scroll, controls ≥44px, AA contrast, no JS errors |

## Not run
See `docs/MANUAL-TESTS.md` and `docs/LIMITATIONS.md`.

## Bugs found and fixed during QA
Duplicate on lost-response retry, false duplicate warning, DST/backdating errors, weight cleared to 0, 320px layout, `history` name shadowing `window.history`.
