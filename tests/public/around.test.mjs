import test from 'node:test';
import assert from 'node:assert/strict';
import { around } from '../../src/around.js';

// Ten rows as rank gives them: m0 to m9, from 100 points down to 10.
const board = Object.freeze(Array.from({ length: 10 }, (_, i) => Object.freeze({
  id: `m${i}`, points: BigInt(100 - 10 * i), since: 0, rank: i + 1,
})));
const view = (window) => ({ start: window.start, ids: window.rows.map((r) => r.id) });

test('the member in the middle; with an even size, one row more above', () => {
  assert.deepEqual(view(around(board, 'm5', 3)), { start: 4, ids: ['m4', 'm5', 'm6'] });
  assert.deepEqual(view(around(board, 'm5', 4)), { start: 3, ids: ['m3', 'm4', 'm5', 'm6'] });
  assert.deepEqual(view(around(board, 'm5', 1)), { start: 5, ids: ['m5'] });
});

test('at either end, the window stops at the end of the board', () => {
  assert.deepEqual(view(around(board, 'm0', 3)), { start: 0, ids: ['m0', 'm1', 'm2'] });
  assert.deepEqual(view(around(board, 'm1', 4)), { start: 0, ids: ['m0', 'm1', 'm2', 'm3'] });
  assert.deepEqual(view(around(board, 'm9', 3)), { start: 7, ids: ['m7', 'm8', 'm9'] });
  assert.deepEqual(view(around(board, 'm8', 4)), { start: 6, ids: ['m6', 'm7', 'm8', 'm9'] });
});

test('a board smaller than the window is shown whole; a member not on it sees the top', () => {
  assert.deepEqual(view(around(board, 'm5', 100)), { start: 0, ids: board.map((r) => r.id) });
  assert.deepEqual(view(around(board, 'nobody', 3)), { start: 0, ids: ['m0', 'm1', 'm2'] });
  assert.deepEqual(around([], 'm1', 5), { start: 0, rows: [] });
});

test('the same rows, not copies, in a new array', () => {
  const all = around(board, 'm3', 10);
  assert.notEqual(all.rows, board);
  assert.equal(all.rows.length, 10);
  all.rows.forEach((r, k) => assert.equal(r, board[k]));
  const two = around(board, 'm7', 2);
  assert.equal(two.start, 6);
  assert.equal(two.rows[0], board[6]);
  assert.deepEqual(Object.keys(two).sort(), ['rows', 'start']);
});

test('the wrong kind of argument', () => {
  assert.throws(() => around('m1', 'm1', 3), TypeError);
  assert.throws(() => around(board, 5, 3), TypeError);
  assert.throws(() => around(board, 'm1', 1.5), TypeError);
  assert.throws(() => around(board, 'm1', 0), RangeError);
  assert.throws(() => around(board, 'm1', 101), RangeError);
});
