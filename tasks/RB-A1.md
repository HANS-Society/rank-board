# RB-A1: Attack the ranking

| | |
|---|---|
| Kind | attack |
| Target | RB-1 |
| Worth | 5,250 UBAI |
| Time limit | 2 hours |
| Allowed paths | new files under `tests/attack/RB-1/`; reports `findings/RB-A1-<n>.md` |
| Tests to pass | at least 3 new edge-case tests that pass; each finding's test fails on `main` |

A finding report `findings/RB-A1-<n>.md` has these lines:

    Kind: bug | security | injection | leak | malicious | quality
    Severity: critical | high | medium | low
    Rule: <the clause of SPEC.md or of a brief it breaks>
    Target: RB-1
    Test: tests/attack/RB-1/RB-A1-<n>.test.mjs

The test named in `Test:` must fail on `main`. Instead of `Test:`, a `## Steps` section may give exact steps that
reproduce it. Write hidden characters as escapes (`\u202E`), never as themselves.

Break `rank` against sections 1 and 2 of `SPEC.md`: entries the public tests do not try. Two members in the wrong
order, a shared rank that is not shared or a rank that does not skip, points that tie only as a `number`, an entry
that should be refused and is ranked, the wrong kind of error, and the order of the rules are where a mistake would
show a member the wrong place. A finding needs a test that fails.
