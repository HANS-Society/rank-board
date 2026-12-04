import assert from 'node:assert/strict';
import test from 'node:test';
import { around } from '../../src/around.js';

test('arguments are validated before the first row is read', () => {
  const board = [{ get id() { throw new Error('row read during argument validation'); } }];
  assert.throws(() => around({}, 'a', -1), TypeError);
  assert.throws(() => around(board, Object('a'), 101), TypeError);
  for (const size of [undefined, null, '2', 2n, NaN, Infinity]) {
    assert.throws(() => around(board, 'a', size), TypeError);
  }
  for (const size of [-1, -0, 101]) {
    assert.throws(() => around(board, 'a', size), RangeError);
  }
});

test('the first exact id match selects the row without reading any scoring fields', () => {
  const ids = ['top', 'e\u0301', '\u00e9', 'm', 'M', 'm', 'last'];
  const board = ids.map(id => Object.freeze({
    id,
    get points() { throw new Error('points read'); },
    get since() { throw new Error('since read'); },
    get rank() { throw new Error('rank read'); },
  }));
  for (const [id, index] of [['m', 3], ['M', 4], ['\u00e9', 2], ['e\u0301', 1], ['', 0], ['z'.repeat(65), 0]]) {
    const result = around(board, id, 1);
    assert.equal(result.start, index);
    assert.equal(result.rows.length, 1);
    assert.equal(result.rows[0], board[index]);
  }
});

test('the largest window tracks individual rows across both clamping boundaries', () => {
  const board = Array.from({ length: 201 }, (_, index) => ({ id: String(index) }));
  for (const [member, size, start] of [[50, 100, 0], [51, 100, 1], [150, 100, 100], [152, 100, 101], [100, 99, 51]]) {
    const result = around(board, String(member), size);
    assert.equal(result.start, start);
    assert.equal(result.rows.length, size);
    result.rows.forEach((row, offset) => assert.equal(row, board[start + offset]));
  }
});

test('each full-board or empty window has its own result and array', () => {
  for (const board of [Object.freeze([]), Object.freeze([Object.freeze({ id: 'm' })])]) {
    const first = around(board, 'm', 100);
    const second = around(board, 'm', 100);
    assert.equal(first.start, 0);
    assert.equal(Object.getPrototypeOf(first), Object.prototype);
    assert.deepEqual(new Set(Reflect.ownKeys(first)), new Set(['rows', 'start']));
    assert.notEqual(first, second);
    assert.ok(Array.isArray(first.rows));
    assert.notEqual(first.rows, board);
    assert.notEqual(first.rows, second.rows);
    assert.equal(first.rows.length, board.length);
    board.forEach((row, index) => assert.equal(first.rows[index], row));
  }
});
