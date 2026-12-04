// RB-V1: what the tests of this folder share. Sections 2 and 3 of SPEC.md put into code once more, as one road from
// the entries to what a member sees, by other steps than src/rank.js and src/around.js take: the order by a merge of
// sorted halves, the rank by counting, the window by its two ends.

export const SAFE = Number.MAX_SAFE_INTEGER;

/** One entry. */
export const entry = (id, points, since) => ({ id, points, since });

/** A fixed run of whole numbers below `limit`: the same on every machine, with no clock and no random source. */
export function run(count, limit, start = 12345) {
  const numbers = [];
  let state = start;
  for (let index = 0; index < count; index += 1) {
    state = (state * 48271) % 2147483647;
    numbers.push(state % limit);
  }
  return numbers;
}

/** A list in a mixed order that is the same on every machine. */
export function mixed(list, start = 12345) {
  const out = [...list];
  const picks = run(out.length, 2147483647, start);
  for (let index = out.length - 1; index > 0; index -= 1) {
    const other = picks[index] % (index + 1);
    [out[index], out[other]] = [out[other], out[index]];
  }
  return out;
}

/** `count` entries with many ties on points and on time. Their ids are `m` and a number, in a mixed order. */
export function members(count, start = 1) {
  const scores = run(count, 1 + Math.floor(count / 4), start);
  const times = run(count, 3, start + 1);
  const names = mixed(Array.from({ length: count }, (_, index) => `m${index}`), start + 2);
  return names.map((id, index) => entry(id, BigInt(scores[index]), times[index]));
}

/** R6: whether `one` stands above `other`. Ids are compared one code unit at a time. */
export function above(one, other) {
  if (one.points !== other.points) return one.points > other.points;
  if (one.since !== other.since) return one.since < other.since;
  const shared = Math.min(one.id.length, other.id.length);
  for (let index = 0; index < shared; index += 1) {
    const [low, high] = [one.id.charCodeAt(index), other.id.charCodeAt(index)];
    if (low !== high) return low < high;
  }
  return one.id.length < other.id.length;
}

/** R6 by hand: the list cut in two, each half ordered, and the two halves merged from the top down. */
function ordered(list) {
  if (list.length <= 1) return list;
  const half = Math.floor(list.length / 2);
  const left = ordered(list.slice(0, half));
  const right = ordered(list.slice(half));
  const merged = [];
  let low = 0;
  let high = 0;
  while (low < left.length && high < right.length) {
    if (above(right[high], left[low])) merged.push(right[high++]);
    else merged.push(left[low++]);
  }
  while (low < left.length) merged.push(left[low++]);
  while (high < right.length) merged.push(right[high++]);
  return merged;
}

/** R6 to R8: the board of the entries as plain rows, with each rank counted as R7 words it. */
export function boardOf(entries) {
  const counts = new Map();
  for (const one of entries) counts.set(one.points, (counts.get(one.points) ?? 0) + 1);
  const more = new Map();
  let seen = 0;
  for (const points of [...counts.keys()].sort((left, right) => (left > right ? -1 : 1))) {
    more.set(points, seen);
    seen += counts.get(points);
  }
  return ordered([...entries]).map((one) => {
    return { id: one.id, points: one.points, since: one.since, rank: more.get(one.points) + 1 };
  });
}

/** A4 and A5 by the two ends of the window: where it starts and where it stops on a board of `count` rows. */
export function ends(count, index, size) {
  if (index < 0) return [0, Math.min(size, count)];
  const half = (size - (size % 2)) / 2;
  const last = Math.max(0, count - size);
  const start = Math.min(Math.max(index - half, 0), last);
  return [start, Math.min(start + size, count)];
}

/** What a member sees, from the entries alone: `{ start, rows }` with plain rows. */
export function seen(entries, id, size) {
  const board = boardOf(entries);
  const [start, stop] = ends(board.length, board.findIndex((row) => row.id === id), size);
  return { start, rows: board.slice(start, stop) };
}

/** The first difference between rows and the plain rows they should equal, or null when there is none. */
export function differs(rows, expected) {
  if (!Array.isArray(rows) || rows.length !== expected.length) return 'not the same number of rows';
  for (let index = 0; index < expected.length; index += 1) {
    const [row, wanted] = [rows[index], expected[index]];
    for (const name of ['id', 'points', 'since', 'rank']) {
      if (!Object.is(row[name], wanted[name])) {
        return `row ${index}: ${name} is ${String(row[name])}, not ${String(wanted[name])} (id ${wanted.id})`;
      }
    }
  }
  return null;
}

/** T1 on one answer of around: null when it holds, or what is wrong. `index` is the member's place on the board. */
export function faultOf(board, index, size, answer) {
  const { start, rows } = answer;
  if (!Number.isInteger(start) || start < 0 || !Array.isArray(rows)) return 'no window';
  if (rows.length !== Math.min(size, board.length)) return `${rows.length} rows`;
  if (index < start || index >= start + rows.length) return `the member is not among rows ${start} and on`;
  if (rows[index - start] !== board[index]) return 'the row of the member is not their row on the board';
  for (let place = 0; place < rows.length; place += 1) {
    if (rows[place] !== board[start + place]) return `row ${place} of the window is not row ${start + place}`;
  }
  return null;
}

/** What a call does: 'answer', or the kind of error it throws. */
export function outcome(call) {
  try {
    call();
    return 'answer';
  } catch (error) {
    if (error instanceof TypeError && error.name === 'TypeError') return 'TypeError';
    if (error instanceof RangeError && error.name === 'RangeError') return 'RangeError';
    return `another error: ${String(error)}`;
  }
}

/** R1 to R5 with B1: what rank does with a value: 'answer', or the kind of error the first broken rule asks for. */
export function verdict(entries) {
  if (!Array.isArray(entries)) return 'TypeError';
  if (entries.length > 10000) return 'RangeError';
  const list = Array.from(entries);
  const typed = (one) => one !== null && typeof one === 'object' && typeof one.id === 'string'
    && typeof one.points === 'bigint' && typeof one.since === 'number' && Number.isFinite(one.since)
    && one.since % 1 === 0;
  if (!list.every(typed)) return 'TypeError';
  const inside = (one) => one.id.length >= 1 && one.id.length <= 64 && one.points >= 0n && one.since >= 0
    && one.since <= SAFE;
  if (!list.every(inside)) return 'RangeError';
  for (let low = 0; low < list.length; low += 1) {
    for (let high = low + 1; high < list.length; high += 1) {
      if (list[low].id === list[high].id) return 'RangeError';
    }
  }
  return 'answer';
}

/** A1 to A3 with B1: what around does with three values: 'answer', or the kind of error the first broken rule asks. */
export function windowVerdict(ranked, id, size) {
  if (!Array.isArray(ranked) || typeof id !== 'string') return 'TypeError';
  if (typeof size !== 'number' || !Number.isFinite(size) || size % 1 !== 0) return 'TypeError';
  return size < 1 || size > 100 ? 'RangeError' : 'answer';
}
