// RB-A2: what the tests of this folder share. Boards as rank gives them, and A4 and A5 of SPEC.md put into code a
// second time, one step of the sentence at a time, with the `ranked.slice` that A4 names.

/** A board of `count` rows whose ids are m0, m1, ... (or what `name` makes of the index), from the top down. */
export function boardOf(count, name = (index) => `m${index}`) {
  return Array.from({ length: count }, (_, index) => {
    return { id: name(index), points: BigInt(count - index), since: index, rank: index + 1 };
  });
}

/** A4 and A5 as SPEC.md words them. */
export function windowOf(ranked, id, size) {
  const count = ranked.length;
  const found = ranked.findIndex((row) => row.id === id);
  if (found === -1) return { start: 0, rows: ranked.slice(0, size) };
  let start = found - (size - (size % 2)) / 2;
  if (start > count - size) start = count - size;
  if (start < 0) start = 0;
  return { start, rows: ranked.slice(start, start + size) };
}

/** The first difference between an answer of around and the window SPEC.md asks for, or null when there is none. */
export function differs(answer, expected) {
  if (answer === null || typeof answer !== 'object') return 'the answer is not an object';
  if (answer.start !== expected.start) return `start is ${String(answer.start)}, not ${expected.start}`;
  if (!Array.isArray(answer.rows)) return 'rows is not an array';
  if (answer.rows.length !== expected.rows.length) {
    return `${answer.rows.length} rows, not ${expected.rows.length}`;
  }
  for (let index = 0; index < expected.rows.length; index += 1) {
    if (answer.rows[index] !== expected.rows[index]) return `row ${index} of the window is not the row of the board`;
  }
  return null;
}
