// RB-V1: section 4 of SPEC.md, the two functions together. T1: a member always sees their own row as the whole board
// shows it, for boards of every size and for every window size.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { around } from '../../../src/around.js';
import { rank } from '../../../src/rank.js';
import { SAFE, boardOf, differs, entry, members, mixed, seen } from './reference.mjs';

/** T1 on one window: the member's row is in it, and its rows are the rows of the board from `start` on, in order. */
function holds(board, index, size) {
  const row = board[index];
  const { start, rows } = around(board, row.id, size);
  if (!Number.isInteger(start) || start < 0 || !Array.isArray(rows)) return 'no window';
  if (rows.length !== Math.min(size, board.length)) return `${rows.length} rows`;
  if (index < start || index >= start + rows.length) return `the member is not among rows ${start} and on`;
  if (rows[index - start] !== row) return 'the row of the member is not their row on the board';
  for (let place = 0; place < rows.length; place += 1) {
    if (rows[place] !== board[start + place]) return `row ${place} of the window is not row ${start + place}`;
  }
  return null;
}

test('T1: every member of every board of 0 to 120 members, at every size from 1 to 100', () => {
  let count = 0;
  for (let length = 0; length <= 120; length += 1) {
    const entries = members(length, length + 1);
    const board = rank(entries);
    assert.equal(board.length, length);
    for (let index = 0; index < length; index += 1) {
      for (let size = 1; size <= 100; size += 1) {
        const fault = holds(board, index, size);
        if (fault !== null) assert.fail(`${length} members, row ${index}, size ${size}: ${fault}`);
        count += 1;
      }
    }
  }
  assert.equal(count, 100 * ((120 * 121) / 2));
});

test('T1: the row a member sees is their entry with the rank R7 gives it, counted from the entries', () => {
  let count = 0;
  for (const length of [1, 2, 3, 10, 57, 100, 101, 250]) {
    const entries = members(length, 500 + length);
    const board = rank(entries);
    for (const mine of entries) {
      const more = entries.filter((other) => other.points > mine.points).length;
      for (const size of [1, 2, 3, 50, 99, 100]) {
        const { rows } = around(board, mine.id, size);
        const own = rows.filter((row) => row.id === mine.id);
        assert.equal(own.length, 1);
        assert.deepEqual(own[0], { id: mine.id, points: mine.points, since: mine.since, rank: more + 1 });
        assert.notEqual(own[0], mine);
        count += 1;
      }
    }
  }
  assert.equal(count, (1 + 2 + 3 + 10 + 57 + 100 + 101 + 250) * 6);
});

test('T1 from the entries alone: every window is what sections 2 and 3 give when put into code once more', () => {
  let count = 0;
  for (let length = 0; length <= 60; length += 1) {
    const entries = members(length, 900 + length);
    const board = rank(entries);
    assert.equal(differs(board, boardOf(entries)), null);
    for (const id of [...entries.map((one) => one.id), 'nobody']) {
      for (let size = 1; size <= 100; size += 1) {
        const answer = around(board, id, size);
        const expected = seen(entries, id, size);
        const fault = answer.start === expected.start ? differs(answer.rows, expected.rows) : `start ${answer.start}`;
        if (fault !== null) assert.fail(`${length} members, ${id}, size ${size}: ${fault}`);
        count += 1;
      }
    }
  }
  assert.equal(count, 100 * ((60 * 61) / 2 + 61));
});

test('T1 on long boards: 1,000 and 10,000 members, at the ends, next to them and in the middle', () => {
  for (const length of [1000, 10000]) {
    const entries = members(length, length);
    const board = rank(entries);
    const expected = boardOf(entries);
    assert.equal(differs(board, expected), null);
    const half = length / 2;
    const places = [0, 1, 2, 49, 50, 51, half - 1, half, half + 1, length - 52, length - 51, length - 50, length - 49,
      length - 3, length - 2, length - 1];
    for (const index of places) {
      for (let size = 1; size <= 100; size += 1) {
        const fault = holds(board, index, size);
        if (fault !== null) assert.fail(`${length} members, row ${index}, size ${size}: ${fault}`);
        const answer = around(board, board[index].id, size);
        assert.equal(differs(answer.rows, expected.slice(answer.start, answer.start + size)), null);
      }
    }
  }
});

test('T1 for entries of every kind rank accepts: ties, scores past 2^64, the ends of time, ids that are alike', () => {
  const point = (...codes) => String.fromCodePoint(...codes);
  // After the plain ids: an e with an acute accent as one character and as two, a Latin and a Cyrillic a, an emoji,
  // half of it, and ids of the shortest and of the longest length.
  const ids = ['Ann', 'ann', 'ANN', 'ann ', ' ann', '1', '01', '10', '9', 'constructor', 'toString', 'length', 'id',
    point(0xe9), `e${point(0x301)}`, 'a', point(0x430), point(0x1f600), point(0xd83d), 'x', 'x'.repeat(64),
    point(0x1f600).repeat(32), ' ', 'null', 'undefined', '0', '-1', 'B', 'aa'];
  const scores = [0n, 1n, 1n << 64n, (1n << 64n) + 1n, 10n ** 40n, 10n ** 40n, 1n << 64n];
  const times = [0, SAFE, 1, SAFE - 1, 0, 2 ** 32, -0];
  const entries = ids.map((id, index) => entry(id, scores[index % 7], times[(index * 3) % 7]));
  let count = 0;
  for (const given of [entries, entries.toReversed(), mixed(entries, 4), mixed(entries, 5)]) {
    const board = rank(given);
    assert.equal(differs(board, boardOf(entries)), null);
    for (let index = 0; index < board.length; index += 1) {
      for (let size = 1; size <= 100; size += 1) {
        const fault = holds(board, index, size);
        if (fault !== null) assert.fail(`row ${index}, size ${size}: ${fault}`);
        const answer = around(board, board[index].id, size);
        const expected = seen(entries, board[index].id, size);
        assert.equal(answer.start, expected.start);
        assert.equal(differs(answer.rows, expected.rows), null);
        count += 1;
      }
    }
  }
  assert.equal(count, 4 * 29 * 100);
});

test('what a member sees does not depend on the order the entries were given in', () => {
  const entries = members(90, 7);
  const board = rank(entries);
  const calls = [];
  for (const one of [entries[0], entries[1], entries[44], entries[88], entries[89]]) {
    for (const size of [1, 2, 9, 10, 89, 90, 91, 100]) calls.push([one.id, size]);
  }
  const first = calls.map(([id, size]) => around(board, id, size));
  for (let round = 0; round < 60; round += 1) {
    const again = rank(mixed(entries, 300 + round));
    for (const [place, [id, size]] of calls.entries()) {
      const answer = around(again, id, size);
      assert.equal(answer.start, first[place].start);
      const fault = differs(answer.rows, first[place].rows);
      if (fault !== null) assert.fail(`order ${round}, ${id}, size ${size}: ${fault}`);
    }
  }
});
