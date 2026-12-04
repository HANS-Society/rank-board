// RB-V1: section 4 of SPEC.md on boards of more sizes, where the window meets an end of the board, and what follows
// from T1 along a board: neighbours see nearly the same rows, no row is left out, a stranger sees the top.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { around } from '../../../src/around.js';
import { rank } from '../../../src/rank.js';
import { ends, entry, faultOf, members, mixed } from './reference.mjs';

test('T1 for boards of 121 to 600 members and five longer ones: the members where a window meets an end', () => {
  const lengths = [...Array.from({ length: 480 }, (_, index) => 121 + index), 2047, 2048, 4097, 8191, 9999];
  let count = 0;
  for (const length of lengths) {
    const board = rank(members(length, 2000 + length));
    assert.equal(board.length, length);
    for (let size = 1; size <= 100; size += 1) {
      const half = Math.floor(size / 2);
      // The first member whose window ends with the last row of the board.
      const turn = length - size + half;
      for (const index of new Set([0, half - 1, half, half + 1, turn - 1, turn, turn + 1, length - 1])) {
        if (index < 0 || index >= length) continue;
        const answer = around(board, board[index].id, size);
        const fault = faultOf(board, index, size, answer);
        if (fault !== null) assert.fail(`${length} members, row ${index}, size ${size}: ${fault}`);
        if (answer.start !== ends(length, index, size)[0]) {
          assert.fail(`${length} members, row ${index}, size ${size}: start ${answer.start}`);
        }
        count += 1;
      }
    }
  }
  // On each board there are 4, 5, 6 and 7 such members at the sizes 1 to 4, and 8 at each of the 96 other sizes.
  assert.equal(count, 485 * (4 + 5 + 6 + 7 + 96 * 8));
});

test('T1 along a board: neighbours start at the same row or one row on, and no row is in no window', () => {
  let count = 0;
  for (let length = 1; length <= 150; length += 1) {
    const board = rank(members(length, 4000 + length));
    for (let size = 1; size <= 100; size += 1) {
      let last = 0;
      let covered = 0;
      for (let index = 0; index < length; index += 1) {
        const { start, rows } = around(board, board[index].id, size);
        if (start < last || start > last + 1 || start > covered) {
          assert.fail(`${length} members, row ${index}, size ${size}: start ${start} after ${last}`);
        }
        if (rows[index - start] !== board[index]) assert.fail(`${length} members, row ${index}, size ${size}`);
        covered = Math.max(covered, start + rows.length);
        last = start;
        count += 1;
      }
      if (covered !== length) assert.fail(`${length} members, size ${size}: the last window ends at row ${covered}`);
      if (around(board, board[0].id, size).start !== 0) assert.fail(`${length} members, size ${size}: the top`);
    }
  }
  assert.equal(count, 100 * ((150 * 151) / 2));
});

test('A5 on a board rank made: an id that only looks like a member, or that rank refuses, sees the top', () => {
  const point = (...codes) => String.fromCodePoint(...codes);
  // Jose with an acute accent on the e, as one character.
  const jose = `Jos${point(0xe9)}`;
  const named = [entry('Ann', 5n, 1), entry(jose, 9n, 0), entry('a', 0n, 0), entry('x'.repeat(64), 7n, 3)];
  const board = rank([...named, ...members(20, 8)]);
  assert.equal(board.length, 24);
  // After the plain ones: the accent as a character of its own, a Cyrillic a, an id with a NUL after it.
  const strangers = ['ann', 'ANN', 'Ann ', ' Ann', 'An', 'Annn', 'Jose', `Jose${point(0x301)}`, point(0x430), 'A',
    `Ann${point(0)}`, 'm01', 'm1.0', 'M1', 'm20', 'm', 'm1 ', '1', '', 'x'.repeat(65), 'x'.repeat(63),
    'x'.repeat(1000), 'undefined', 'null', 'id', 'rank', '0', 'length', 'constructor', 'toString', 'nobody'];
  let count = 0;
  for (const stranger of strangers) {
    assert.equal(board.some((row) => row.id === stranger), false, stranger);
    for (let size = 1; size <= 100; size += 1) {
      const { start, rows } = around(board, stranger, size);
      if (!Object.is(start, 0) || rows.length !== Math.min(size, 24) || rows === board) {
        assert.fail(`${stranger}, size ${size}: start ${start}, ${rows.length} rows`);
      }
      if (!rows.every((row, place) => row === board[place])) assert.fail(`${stranger}, size ${size}: not the top`);
      count += 1;
    }
  }
  assert.equal(count, 31 * 100);
  // Each of the four by their own name is found, wherever they stand.
  for (const one of named) {
    const { start, rows } = around(board, one.id, 1);
    assert.deepEqual(rows, [{ ...one, rank: board[start].rank }]);
    assert.equal(rows[0], board[start]);
  }
});

test('the table of section 3 on boards rank made: m0 to m9 put in that order by points, by time and by id', () => {
  const ids = Array.from({ length: 10 }, (_, index) => `m${index}`);
  const ways = [
    [ids.map((id, index) => entry(id, BigInt(90 - index), 9 - index)), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
    [ids.map((id, index) => entry(id, (1n << 64n) - BigInt(index), 0)), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
    [ids.map((id, index) => entry(id, 5n, 991 + index)), [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]],
    [ids.map((id) => entry(id, 5n, 7)), [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]],
    [ids.map((id, index) => entry(id, BigInt(3 - Math.floor(index / 3)), index % 3)), [1, 1, 1, 4, 4, 4, 7, 7, 7, 10]],
  ];
  // The member, the size, the start, and the last row of the window.
  const table = [['m5', 3, 4, 6], ['m5', 4, 3, 6], ['m0', 3, 0, 2], ['m1', 4, 0, 3], ['m9', 3, 7, 9], ['m8', 4, 6, 9],
    ['m5', 1, 5, 5], ['m5', 100, 0, 9], ['nobody', 3, 0, 2]];
  let count = 0;
  for (const [number, [entries, ranks]] of ways.entries()) {
    for (const given of [entries, entries.toReversed(), mixed(entries, number + 1)]) {
      const board = rank(given);
      assert.deepEqual(board.map((row) => row.id), ids, `way ${number}`);
      assert.deepEqual(board.map((row) => row.rank), ranks, `way ${number}`);
      for (const [id, size, start, last] of table) {
        const answer = around(board, id, size);
        assert.equal(answer.start, start, `way ${number}, ${id}, size ${size}`);
        assert.deepEqual(answer.rows.map((row) => row.id), ids.slice(start, last + 1));
        assert.deepEqual(answer.rows.map((row) => row.rank), ranks.slice(start, last + 1));
        assert.equal(answer.rows.every((row, place) => row === board[start + place]), true);
        count += 1;
      }
    }
  }
  assert.equal(count, 5 * 3 * 9);
});

test('T1 at the two ends of size: size 1 is the own row alone; boards of 99 to 201 members at size 100', () => {
  let count = 0;
  for (const length of [1, 2, 3, 99, 100, 101, 102, 150, 199, 200, 201]) {
    const board = rank(members(length, 6000 + length));
    for (const [index, row] of board.entries()) {
      const alone = around(board, row.id, 1);
      assert.equal(alone.start, index);
      assert.equal(alone.rows.length, 1);
      assert.equal(alone.rows[0], row);
      const wide = around(board, row.id, 100);
      const fault = faultOf(board, index, 100, wide);
      if (fault !== null) assert.fail(`${length} members, row ${index}: ${fault}`);
      // Fifty rows above the member where the board has them, and never past the last row.
      let start = index - 50;
      if (start > length - 100) start = length - 100;
      if (start < 0) start = 0;
      assert.equal(wide.start, start, `${length} members, row ${index}`);
      if (length <= 100) {
        // The whole board, in a list of its own.
        assert.equal(wide.rows.length, length);
        assert.notEqual(wide.rows, board);
      }
      count += 1;
    }
  }
  assert.equal(count, 1 + 2 + 3 + 99 + 100 + 101 + 102 + 150 + 199 + 200 + 201);
});
