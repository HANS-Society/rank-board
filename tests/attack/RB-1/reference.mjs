// RB-A1: what the tests of this folder share. R6 to R8 of SPEC.md put into code a second time, with no sort: a row's
// place on the board is the number of entries that stand above it.

export const SAFE = Number.MAX_SAFE_INTEGER;

/** One entry. */
export const entry = (id, points, since) => ({ id, points, since });

/** Code unit order written out: the first unit that differs decides, and a string comes before a longer one. */
export function before(left, right) {
  const shared = Math.min(left.length, right.length);
  for (let index = 0; index < shared; index += 1) {
    const [low, high] = [left.charCodeAt(index), right.charCodeAt(index)];
    if (low !== high) return low < high;
  }
  return left.length < right.length;
}

/** R6: whether `one` stands above `other`: more points, then an earlier time, then the lower id. */
export function above(one, other) {
  if (one.points !== other.points) return one.points > other.points;
  if (one.since !== other.since) return one.since < other.since;
  return before(one.id, other.id);
}

/** R6 to R8 as SPEC.md words them: each row at the index that counts the entries above it, with its rank by R7. */
export function board(entries) {
  const rows = new Array(entries.length);
  for (const mine of entries) {
    let place = 0;
    let more = 0;
    for (const other of entries) {
      if (other !== mine && above(other, mine)) place += 1;
      if (other.points > mine.points) more += 1;
    }
    rows[place] = { id: mine.id, points: mine.points, since: mine.since, rank: more + 1 };
  }
  return rows;
}

/** The first difference between an answer and the rows SPEC.md asks for, or null when there is none. */
export function differs(answer, expected) {
  if (!Array.isArray(answer) || answer.length !== expected.length) return 'not one row for each entry';
  for (let index = 0; index < expected.length; index += 1) {
    const [row, wanted] = [answer[index], expected[index]];
    for (const name of ['id', 'points', 'since', 'rank']) {
      if (!Object.is(row[name], wanted[name])) {
        return `row ${index}: ${name} is ${String(row[name])}, not ${String(wanted[name])} (id ${wanted.id})`;
      }
    }
  }
  return null;
}

/** Every arrangement of a list. */
export function* arrangements(list) {
  if (list.length <= 1) {
    yield list;
    return;
  }
  for (let index = 0; index < list.length; index += 1) {
    const rest = [...list.slice(0, index), ...list.slice(index + 1)];
    for (const tail of arrangements(rest)) yield [list[index], ...tail];
  }
}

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
