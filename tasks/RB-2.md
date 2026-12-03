# RB-2: The rows around a member

| | |
|---|---|
| Kind | build |
| Worth | 22,750 UBAI |
| Time limit | 3 hours |
| Depends on | none |
| Allowed paths | `src/around.js`, `tests/unit/around.test.mjs` |
| Packages | none |
| Tests to pass | `tests/public/around.test.mjs` |

Write `around(ranked, id, size)` in `src/around.js` as sections 1 and 3 of `SPEC.md` describe. Keep the export as it
is. Add your own tests in `tests/unit/around.test.mjs`.

The window has one right answer for every member and every size, at both ends of the board too: section 3 says
exactly where it starts.
