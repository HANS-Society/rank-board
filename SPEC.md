# Leaderboard ranks

HANS shows leaderboards on several pages. Each one must put members in the same order and give them the same ranks
wherever it appears, and a member wants to see the rows around their own, not only the top. This competition builds
the two functions behind that. One ranks the entries. One cuts out the window of rows around one member.

Two pure functions, no packages. Points are a `bigint` from the first digit to the last, never a `number`.

## 1. Both functions

B1. When more than one rule is broken, the rule that comes first in that function's list decides what is thrown. A
rule about the entries of a list is checked for every entry before the next rule is checked for any.

B2. Pure. The same arguments give the same answer on any machine: nothing depends on the locale, the time zone or the
clock, nothing global is read or changed, and the arguments are left as they were. The legacy `RegExp`
statics (`RegExp.$1`, `RegExp.lastMatch` and the like) do not count as global state here: a regular expression may be
used, and changing them is not a finding.

## 2. `rank(entries)` in `src/rank.js`

An entry is an object `{ id, points, since }`: who the member is, their points, and when they reached those points
(a time in milliseconds). Returns the ranked rows.

R1. An `entries` that is not an array (`Array.isArray(entries)` is false) throws a `TypeError`.

R2. More than 10,000 entries throw a `RangeError`. No entries is allowed: the answer is `[]`.

R3. Each entry, and each of its three fields, read as `entry.id`, `entry.points` and `entry.since`:

- an entry that is `null` or not an object (`typeof entry` is not `'object'`) throws a `TypeError`;
- an `id` that is not a string throws a `TypeError`;
- a `points` that is not a `bigint` throws a `TypeError`;
- a `since` that is not an integer (`Number.isInteger(since)` is false: `'5'`, `5n`, `1.5`, `NaN`, `undefined`)
  throws a `TypeError`.

A field that is missing reads as `undefined`, so it throws by these rules.

R4. Each entry's values:

- an `id` that is empty or longer than 64 characters (its `length`) throws a `RangeError`;
- a `points` below 0 throws a `RangeError` (points have no upper limit);
- a `since` below 0 or above `Number.MAX_SAFE_INTEGER` throws a `RangeError`.

R5. Two entries with the same `id` throw a `RangeError`. Ids are compared exactly, as `===` compares strings:
`'Ann'` and `'ann'` are two different ids.

R6. The order. One row for each entry, sorted by:

1. `points`, highest first;
2. then `since`, lowest first (who got there first is above);
3. then `id`, by the code units of the string, lowest first: what `a < b` says of two strings, never a locale's
   order (`localeCompare` and `Intl.Collator` are wrong here). So `'B'` comes before `'a'`, and `'a'` before `'aa'`.

The ids are all different, so the order is always exactly one.

R7. The rank. A row's `rank` is 1 plus the number of rows with more points than it has. So rows with equal points
share a rank, and the next rank skips as many places as were shared: 1, 2, 2, 4. Only points count for the rank:
`since` and `id` change the order between equal points, never the rank.

R8. Each row is a new plain object (its prototype is `Object.prototype`) with exactly four own properties: `id`,
`points` and `since`, as in the entry, and `rank`, a `number`. Any other property of an entry is not copied. The
answer is a new array, never `entries` itself, and no row is an entry: `rank(entries)[0] !== entries[0]`.

| `entries` | answer |
|---|---|
| `[]` | `[]` |
| `[{ id: 'a', points: 5n, since: 9 }]` | `[{ id: 'a', points: 5n, since: 9, rank: 1 }]` |

And five entries:

| `id` | `points` | `since` | | row | `rank` |
|---|---|---|---|---|---|
| `'a'` | `50n` | 3 | | `b` | 1 |
| `'b'` | `70n` | 9 | | `c` | 2 |
| `'d'` | `50n` | 1 | | `d` | 2 |
| `'c'` | `50n` | 1 | | `a` | 2 |
| `'e'` | `10n` | 0 | | `e` | 5 |

On the left the entries as given, on the right the rows of the answer in their order: `c` and `d` reached 50 points
at the same time, so their ids decide; `a` reached 50 later.

## 3. `around(ranked, id, size)` in `src/around.js`

Returns `{ start, rows }`, a new plain object with exactly these two properties: `rows`, the rows of a board around
one member, and `start`, the index in the board of the first of them, a `number`.

A1. A `ranked` that is not an array (`Array.isArray(ranked)` is false) throws a `TypeError`. Its rows are not
checked: `around` trusts that `ranked` is what `rank` returned, and reads only each row's `id`.

A2. An `id` that is not a string throws a `TypeError`. Any string is allowed; one that is on no row is simply not
found (A5).

A3. A `size` that is not an integer (`Number.isInteger(size)` is false) throws a `TypeError`. An integer outside 1 to
100 throws a `RangeError`.

A4. The window. N is the number of rows of `ranked`, and i is the index of the first row whose `id` is `id` (by
`===`). Then

    start = i − floor(size / 2), then lowered to N − size if it is above that, then raised to 0 if it is below that

and `rows` holds the rows of `ranked` from index `start`, at most `size` of them: `ranked.slice(start, start + size)`.

So with an odd `size` the member is in the middle; with an even `size` there is one row more above them than below; at
either end of the board the window stops at the end and takes more rows from the other side; and a board with fewer
than `size` rows is shown whole, from `start` 0.

A5. An `id` that no row has gives the top of the board: `start` 0 and the first `size` rows.

A6. `rows` is a new array, never `ranked` itself, even when it holds every row. Its rows are the rows of `ranked`
themselves, not copies: `rows[k] === ranked[start + k]`.

With `board` the rows of 10 members whose ids are `'m0'` to `'m9'`, in that order:

| `id` | `size` | `start` | ids of `rows` |
|---|---|---|---|
| `'m5'` | 3 | 4 | `m4 m5 m6` |
| `'m5'` | 4 | 3 | `m3 m4 m5 m6` |
| `'m0'` | 3 | 0 | `m0 m1 m2` |
| `'m1'` | 4 | 0 | `m0 m1 m2 m3` |
| `'m9'` | 3 | 7 | `m7 m8 m9` |
| `'m8'` | 4 | 6 | `m6 m7 m8 m9` |
| `'m5'` | 1 | 5 | `m5` |
| `'m5'` | 100 | 0 | `m0` to `m9` |
| `'nobody'` | 3 | 0 | `m0 m1 m2` |

## 4. Together

T1. A member always sees their own row as the whole board shows it. For every `entries` that `rank` accepts, every
entry's `id` and every `size` from 1 to 100: the `rows` of `around(rank(entries), id, size)` hold that member's row,
equal to their row in `rank(entries)`, and are the rows of `rank(entries)` from index `start` on, in order.
