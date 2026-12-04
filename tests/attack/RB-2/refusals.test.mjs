// RB-A2: what around refuses (A1 to A3 of SPEC.md), the kind of error each time, and B1: the rule that comes first
// decides. Every way to break a rule is tried together with every way to break each other rule.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { around } from '../../../src/around.js';
import { boardOf } from './reference.mjs';

let conversions = 0;
const convert = () => {
  conversions += 1;
  return 'm1';
};
/** A value that would turn into a string or a number if anything asked it to. */
const sly = () => ({ valueOf: convert, toString: convert, [Symbol.toPrimitive]: convert });

/** What a call does: 'answer', or the kind of error it throws. */
function outcome(call) {
  try {
    call();
    return 'answer';
  } catch (error) {
    if (error instanceof TypeError && error.name === 'TypeError') return 'TypeError';
    if (error instanceof RangeError && error.name === 'RangeError') return 'RangeError';
    return `another error: ${String(error)}`;
  }
}

const KIND = { A1: 'TypeError', A2: 'TypeError', A3a: 'TypeError', A3b: 'RangeError' };
const board = boardOf(10);

const BOARDS = [
  ['', [board, [], Object.freeze(boardOf(3)), boardOf(200)]],
  ['A1', [undefined, null, 'm1', '', 0, 5, 5n, true, Symbol('m1'), {}, { length: 1, 0: { id: 'm1' } }, { id: 'm1' },
    new Set(board), new Map(), (function list() { return arguments; })(...board), board.values(), new Uint8Array(3),
    () => board, sly()]],
];

const IDS = [
  ['', ['m1', 'm9', 'nobody', '', ' ', 'x'.repeat(65), 'x'.repeat(10000), '0', 'constructor',
    String.fromCodePoint(0x1f600), String.fromCodePoint(0xd800)]],
  ['A2', [undefined, null, 0, 1, 5, 1n, NaN, true, false, Symbol('m1'), ['m1'], {}, new String('m1'), sly(),
    () => 'm1', { id: 'm1' }]],
];

const SIZES = [
  ['', [1, 2, 3, 50, 99, 100, 1.0, 1e2, 3.0]],
  ['A3a', [undefined, null, '3', '', 3n, 1.5, 0.5, 99.5, 100.5, 100.00001, NaN, Infinity, -Infinity, true, false,
    new Number(3), [3], {}, sly(), Symbol('3'), Number.MIN_VALUE, -1.5]],
  ['A3b', [0, -0, -1, -100, 101, 102, 1000, 2 ** 31, -(2 ** 31), 2 ** 32 + 3, 2 ** 32, 2 ** 53,
    Number.MAX_SAFE_INTEGER, Number.MIN_SAFE_INTEGER, 1e21, 1e300, Number.MAX_VALUE, -Number.MAX_VALUE]],
];

test('every way to break A1, A2 and A3, alone and with each way to break another, is decided by the first', () => {
  const seen = { answer: 0, TypeError: 0, RangeError: 0 };
  for (const [boardRule, boards] of BOARDS) {
    for (const [idRule, ids] of IDS) {
      for (const [sizeRule, sizes] of SIZES) {
        const expected = KIND[boardRule || idRule || sizeRule] ?? 'answer';
        for (const [place, ranked] of boards.entries()) {
          for (const [index, id] of ids.entries()) {
            for (const [position, size] of sizes.entries()) {
              const actual = outcome(() => around(ranked, id, size));
              if (actual !== expected) {
                assert.fail(`board ${place} of ${boardRule}, id ${index} of ${idRule}, size ${position} of `
                  + `${sizeRule}: ${actual}`);
              }
              seen[actual] += 1;
            }
          }
        }
      }
    }
  }
  assert.deepEqual(seen, { answer: 4 * 11 * 9, TypeError: 19 * 27 * 49 + 4 * 16 * 49 + 4 * 11 * 22,
    RangeError: 4 * 11 * 18 });
  assert.equal(conversions, 0);
});

test('B1 in plain cases: A1 before A2 before A3, and inside A3 the integer before the range', () => {
  assert.equal(outcome(() => around()), 'TypeError');
  assert.equal(outcome(() => around(board)), 'TypeError');
  assert.equal(outcome(() => around(board, 'm1')), 'TypeError');
  // A size of 0 or 101 alone is the RangeError; with a board or an id of the wrong type it is the TypeError.
  for (const size of [0, 101, -1, 1e21]) {
    assert.equal(outcome(() => around(board, 'm1', size)), 'RangeError');
    assert.equal(outcome(() => around([], 'm1', size)), 'RangeError');
    assert.equal(outcome(() => around(board, 5, size)), 'TypeError');
    assert.equal(outcome(() => around('board', 'm1', size)), 'TypeError');
    assert.equal(outcome(() => around({ length: 0 }, 5, size)), 'TypeError');
  }
  // A size that is no integer is the TypeError even when it is far outside 1 to 100.
  for (const size of [0.5, -0.5, 100.5, 1000.5, -1e6 - 0.5, -Infinity, Infinity, NaN]) {
    assert.equal(outcome(() => around(board, 'm1', size)), 'TypeError');
    assert.equal(outcome(() => around([], 'nobody', size)), 'TypeError');
  }
});

test('a refused call reads no row, and an accepted one reads no row before the arguments are checked', () => {
  let reads = 0;
  const row = (id) => ({
    get id() {
      reads += 1;
      return id;
    },
  });
  const watched = [row('m0'), row('m1'), row('m2'), row('m3')];
  const refused = [[watched, 5, 3], [watched, 'm1', 1.5], [watched, 'm1', 0], [watched, 'm1', 101], [watched, null, 0],
    [watched, 'm1', '3'], [watched, 'm1', -0], [watched, undefined, undefined], [watched, 'm3']];
  for (const [ranked, id, size] of refused) assert.notEqual(outcome(() => around(ranked, id, size)), 'answer');
  assert.equal(reads, 0);
  assert.deepEqual(around(watched, 'm3', 2), { start: 2, rows: [watched[2], watched[3]] });
  assert.equal(reads > 0, true);
});

test('every whole size from 1 to 100 is inside, written any way; 0 and 101 are outside on every board', () => {
  for (const length of [0, 1, 2, 99, 100, 101, 250]) {
    const ranked = boardOf(length);
    for (let size = 1; size <= 100; size += 1) {
      const { start, rows } = around(ranked, 'm0', size);
      assert.equal(start, 0);
      assert.equal(rows.length, Math.min(size, length));
    }
    for (const size of [1.0, 100.0, 1e2, 0x64, 5e1, 200 / 2, 99.99999999999999999]) {
      assert.equal(around(ranked, 'm0', size).rows.length, Math.min(size, length));
    }
    for (const size of [0, 101, -0, -1, 100.5, 0.5, 2 ** 32 + 1]) {
      assert.equal(outcome(() => around(ranked, 'm0', size)), Number.isInteger(size) ? 'RangeError' : 'TypeError');
    }
  }
});
