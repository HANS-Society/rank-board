// RB-A2: the window (A4) and the member who is not there (A5), on boards, members and sizes the public tests do not
// try. around is compared with A4 and A5 put into code a second time (reference.mjs), and with what section 3 says
// about the window in words.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { around } from '../../../src/around.js';
import { rank } from '../../../src/rank.js';
import { boardOf, differs, windowOf } from './reference.mjs';

/** Compares one answer of around with A4 and A5. */
function check(board, id, size) {
  const answer = around(board, id, size);
  const fault = differs(answer, windowOf(board, id, size));
  if (fault !== null) assert.fail(`${board.length} rows, id ${JSON.stringify(id)}, size ${size}: ${fault}`);
  return answer;
}

test('A4: every member of every board of 0 to 110 rows, at every size from 1 to 100', () => {
  let count = 0;
  for (let length = 0; length <= 110; length += 1) {
    const board = boardOf(length);
    for (let index = 0; index < length; index += 1) {
      for (let size = 1; size <= 100; size += 1) {
        check(board, `m${index}`, size);
        count += 1;
      }
    }
  }
  assert.equal(count, 100 * ((110 * 111) / 2));
});

test('section 3 in words: the member in the middle, one more above when even, the ends, the short board', () => {
  let middle = 0;
  let ends = 0;
  for (let length = 1; length <= 70; length += 1) {
    const board = boardOf(length);
    for (let index = 0; index < length; index += 1) {
      for (let size = 1; size <= 100; size += 1) {
        const { start, rows } = around(board, `m${index}`, size);
        const above = index - start;
        const below = rows.length - 1 - above;
        const shown = `${length} rows, member ${index}, size ${size}: start ${start}, ${rows.length} rows`;
        // Never longer than size, never past either end, and the member is one of the rows.
        if (rows.length !== Math.min(size, length) || start < 0 || start + rows.length > length) assert.fail(shown);
        if (above < 0 || below < 0 || rows[above] !== board[index]) assert.fail(shown);
        if (length <= size) {
          if (start !== 0) assert.fail(shown);
        } else if (above === below || (size % 2 === 0 && above === below + 1)) {
          middle += 1;
        } else {
          // Off the middle only at an end of the board, with the rows it lacks there taken from the other side.
          const atTop = start === 0 && above < below;
          const atBottom = start + size === length && above > below;
          if (!atTop && !atBottom) assert.fail(shown);
          ends += 1;
        }
      }
    }
  }
  assert.equal(middle > 50000 && ends > 50000, true, `${middle} in the middle, ${ends} at an end`);
});

test('A5: a member who is on no row sees the top, on every board of 0 to 110 rows at every size', () => {
  let count = 0;
  for (let length = 0; length <= 110; length += 1) {
    const board = boardOf(length);
    for (const id of ['nobody', '', 'm', 'M0', 'm0 ', ' m0', 'm00', `m${length}`, 'm-1', 'm1.0', '0', 'id']) {
      for (let size = 1; size <= 100; size += 1) {
        const { start, rows } = check(board, id, size);
        if (start !== 0 || rows.length !== Math.min(size, length)) assert.fail(`${length} rows, ${id}, size ${size}`);
        count += 1;
      }
    }
  }
  assert.equal(count, 111 * 12 * 100);
});

test('long boards, up to 100,000 rows: members at both ends, next to them and in the middle', () => {
  let count = 0;
  for (const length of [101, 102, 199, 200, 201, 1000, 10000, 100000]) {
    const board = boardOf(length);
    const half = Math.floor(length / 2);
    const members = [0, 1, 2, 48, 49, 50, 51, 52, half - 1, half, half + 1, length - 53, length - 52, length - 51,
      length - 50, length - 49, length - 48, length - 3, length - 2, length - 1];
    for (const index of members) {
      for (const size of [1, 2, 3, 4, 49, 50, 51, 98, 99, 100]) {
        const { start, rows } = check(board, `m${index}`, size);
        if (rows.length !== size || start > index || start + size <= index) assert.fail(`${length}, ${index}, ${size}`);
        count += 1;
      }
    }
    assert.deepEqual(around(board, `m${length - 1}`, 100).start, length - 100);
    assert.deepEqual(around(board, 'm50', 100).start, 0);
    assert.deepEqual(around(board, 'm51', 100).start, 1);
    assert.deepEqual(around(board, 'm51', 99).start, 2);
  }
  assert.equal(count, 8 * 20 * 10);
});

test('A4: when a board holds an id twice, the first row with it decides', () => {
  const board = boardOf(300, (index) => (index % 100 === 60 ? 'twice' : `m${index}`));
  for (let size = 1; size <= 100; size += 1) {
    const { start, rows } = check(board, 'twice', size);
    assert.equal(rows[60 - start], board[60]);
    assert.equal(start, 60 - Math.floor(size / 2));
  }
  const same = boardOf(40, () => 'x');
  for (let size = 1; size <= 100; size += 1) {
    const { start, rows } = check(same, 'x', size);
    assert.equal(start, 0);
    assert.equal(rows[0], same[0]);
    assert.equal(rows.length, Math.min(size, 40));
  }
  const ids = ['a', 'b', 'c', 'b', 'd', 'b', 'e'];
  const short = boardOf(7, (index) => ids[index]);
  assert.deepEqual(around(short, 'b', 1), { start: 1, rows: [short[1]] });
  assert.deepEqual(around(short, 'b', 3), { start: 0, rows: short.slice(0, 3) });
  assert.deepEqual(around(short, 'b', 4), { start: 0, rows: short.slice(0, 4) });
  assert.deepEqual(around(short, 'e', 3), { start: 4, rows: short.slice(4, 7) });
});

test('boards as rank returns them, shared ranks and all: the window is cut from the board itself', () => {
  const entries = Array.from({ length: 150 }, (_, index) => {
    return { id: `p${(index * 37) % 150}`, points: BigInt(index % 6) << 60n, since: (index * 11) % 4 };
  });
  const board = rank(entries);
  let count = 0;
  for (const [index, row] of board.entries()) {
    for (let size = 1; size <= 100; size += 1) {
      const { start, rows } = check(board, row.id, size);
      if (rows[index - start] !== row || rows.length !== size) assert.fail(`${row.id}, size ${size}`);
      count += 1;
    }
  }
  assert.equal(count, 150 * 100);
  assert.equal(board.length, 150);
});
