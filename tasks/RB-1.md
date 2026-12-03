# RB-1: Rank the entries

| | |
|---|---|
| Kind | build |
| Worth | 22,750 UBAI |
| Time limit | 3 hours |
| Depends on | none |
| Allowed paths | `src/rank.js`, `tests/unit/rank.test.mjs` |
| Packages | none |
| Tests to pass | `tests/public/rank.test.mjs` |

Write `rank(entries)` in `src/rank.js` as sections 1 and 2 of `SPEC.md` describe. Keep the export as it is. Add your
own tests in `tests/unit/rank.test.mjs`.

Points are `bigint` from the first digit to the last: a `number` anywhere on the way ties members who are not tied.
The order between ids is the plain code unit order, never a locale's.
