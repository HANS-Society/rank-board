// RB-A2: which row is the member's (A2 and A4 of SPEC.md): the first row whose id is the id by ===. No case folding,
// no trimming, no normal form, no number read out of a string. Characters outside ASCII are built from their code
// points, so this file holds none of them.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { around } from '../../../src/around.js';
import { boardOf, differs, windowOf } from './reference.mjs';

const point = (...codes) => String.fromCodePoint(...codes);

// Ids that are alike and are all different strings. After the plain ones: an e with an acute accent as one
// character and as two, a Latin a and a Cyrillic a, a fullwidth a, an emoji, half of that emoji, and an id that ends
// in a character with the code 0.
const ALIKE = ['Ann', 'ann', 'ANN', 'ann ', ' ann', 'an', 'annn', point(0xe9), `e${point(0x301)}`, 'a', point(0x430),
  point(0xff41), '1', '01', '1.0', '1e0', '+1', '0', '-0', 'constructor', 'toString', 'valueOf', 'length', 'id',
  'null', 'undefined', 'NaN', 'true', point(0x1f600), point(0xd83d), `a${point(0)}`, 'x'.repeat(64), 'x'.repeat(65),
  'x'.repeat(63)];

test('each of 34 ids that are alike is found on its own row and on no other, at every size', () => {
  const board = boardOf(ALIKE.length, (index) => ALIKE[index]);
  assert.equal(new Set(ALIKE).size, 34);
  for (const turned of [board, board.toReversed()]) {
    for (const [index, row] of turned.entries()) {
      for (let size = 1; size <= 100; size += 1) {
        const answer = around(turned, row.id, size);
        const fault = differs(answer, windowOf(turned, row.id, size));
        if (fault !== null) assert.fail(`id ${index}, size ${size}: ${fault}`);
        if (answer.rows[index - answer.start] !== row) assert.fail(`id ${index}, size ${size}: not in the window`);
      }
      assert.deepEqual(around(turned, row.id, 1), { start: index, rows: [row] });
    }
  }
});

test('an id that is only like an id on the board is on no row: the top of the board', () => {
  const board = boardOf(12, (index) => ['Ann', point(0xe9), 'm2', '10', 'a', 'x'.repeat(64)][index] ?? `m${index}`);
  const strangers = ['ann', 'ANN', 'Ann ', ' Ann', 'An', 'Annn', `Ann${point(0)}`, `e${point(0x301)}`, 'e', 'M2', 'm02',
    'm2.0', '1', '010', '1e1', 'A', point(0x430), point(0xff41), 'x'.repeat(63), 'x'.repeat(65), '', ' ', 'm', 'm12',
    'm-1', 'rank', 'points', 'since', 'id', '0', '11'];
  for (const id of strangers) {
    for (const size of [1, 2, 3, 11, 12, 13, 100]) {
      const answer = around(board, id, size);
      assert.equal(answer.start, 0, JSON.stringify(id));
      assert.equal(answer.rows.length, Math.min(size, 12));
      assert.equal(answer.rows.every((row, index) => row === board[index]), true);
    }
  }
  // The same strings are found when the board holds them.
  const held = boardOf(strangers.length + 20, (index) => strangers[index - 20] ?? `n${index}`);
  for (const [index, id] of strangers.entries()) assert.equal(around(held, id, 1).start, index + 20);
});

test('a row whose id is not a string is never the member: 5 is not the id of a row with the number 5', () => {
  let conversions = 0;
  const convert = () => {
    conversions += 1;
    return 'm';
  };
  const others = [5, 5n, null, undefined, true, NaN, ['m'], new String('m'), { toString: convert, valueOf: convert },
    { [Symbol.toPrimitive]: convert }, Symbol('m')];
  const board = [...others.map((id) => ({ id })), {}, { name: 'm' }, { id: 'm' }, { id: '5' }];
  for (const id of ['m', '5']) {
    const index = id === 'm' ? 13 : 14;
    assert.deepEqual(around(board, id, 1), { start: index, rows: [board[index]] });
    assert.deepEqual(around(board, id, 3), { start: 12, rows: board.slice(12, 15) });
  }
  for (const id of ['null', 'undefined', 'true', 'NaN', '5n', '', '[object Object]', 'Symbol(m)', 'name']) {
    assert.deepEqual(around(board, id, 2), { start: 0, rows: [board[0], board[1]] });
  }
  assert.equal(conversions, 0);
});

test('A2: any string is an id: the empty one, one of 100,000 characters, one that is half a character', () => {
  const long = 'm'.repeat(100000);
  const ids = ['top', '', long, point(0xdc00), `${long}!`, ' ', '\n', 'last'];
  const board = boardOf(ids.length, (index) => ids[index]);
  for (const [index, id] of ids.entries()) {
    assert.deepEqual(around(board, id, 1), { start: index, rows: [board[index]] });
    assert.equal(differs(around(board, id, 4), windowOf(board, id, 4)), null);
  }
  const plain = boardOf(5);
  for (const id of ['', long, point(0xdc00), ' ', '\n', `${long}?`]) {
    assert.deepEqual(around(plain, id, 2), { start: 0, rows: [plain[0], plain[1]] });
  }
});
