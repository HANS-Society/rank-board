# RB-A2: Attack the window

| | |
|---|---|
| Kind | attack |
| Target | RB-2 |
| Worth | 5,250 UBAI |
| Time limit | 2 hours |
| Allowed paths | new files under `tests/attack/RB-2/`; reports `findings/RB-A2-<n>.md` |
| Tests to pass | at least 3 new edge-case tests that pass; each finding's test fails on `main` |

A finding report `findings/RB-A2-<n>.md` has these lines:

    Kind: bug | security | injection | leak | malicious | quality
    Severity: critical | high | medium | low
    Rule: <the clause of SPEC.md or of a brief it breaks>
    Target: RB-2
    Test: tests/attack/RB-2/RB-A2-<n>.test.mjs

The test named in `Test:` must fail on `main`. Instead of `Test:`, a `## Steps` section may give exact steps that
reproduce it. Write hidden characters as escapes (`\u202E`), never as themselves.

Break `around` against sections 1 and 3 of `SPEC.md`: boards, ids and sizes the public tests do not try. A window that
misses the member, starts one row off, runs past an end of the board or is longer than `size`, the wrong kind of
error, and the order of the rules are where a mistake would show a member the wrong rows. A finding needs a test that
fails.
