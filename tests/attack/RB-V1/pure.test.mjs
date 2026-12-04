// RB-V1: B2 of SPEC.md for the two functions used together: no clock, no random source and no locale is read, the
// arguments are left as they were, nothing is kept from one call to the next, and nothing global is changed.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { around } from '../../../src/around.js';
import { rank } from '../../../src/rank.js';
import { boardOf, differs, entry, members, mixed, seen } from './reference.mjs';

const point = (...codes) => String.fromCodePoint(...codes);

/** Entries whose order a locale would change: capitals, accents and digits in the ids, all on the same points. */
function touchy() {
  const ids = ['b', 'B', 'a', 'A', 'aa', 'Z', '10', '9', '2', point(0xe4), point(0xe9), `e${point(0x301)}`, 'z',
    point(0x130), point(0x131), 'i', 'I', point(0xdf), 'ss'];
  return [...ids.map((id) => entry(id, 7n, 3)), ...members(30, 12)];
}

/** Every window of every member, and of a stranger, at six sizes: the starts and the ids, as plain values. */
function everything(entries) {
  const board = rank(entries);
  const out = [];
  for (const id of [...entries.map((one) => one.id), 'nobody']) {
    for (const size of [1, 2, 7, 48, 49, 100]) {
      const { start, rows } = around(board, id, size);
      out.push([id, size, start, rows.map((row) => `${row.id} ${row.points} ${row.since} ${row.rank}`)]);
    }
  }
  return out;
}

test('B2: the two together read no clock, no random source and no locale, and answer the same again', () => {
  const entries = touchy();
  const expected = everything(entries);
  const guards = [[Date, 'now'], [Math, 'random'], [String.prototype, 'localeCompare'],
    [String.prototype, 'toLocaleLowerCase'], [String.prototype, 'toLocaleUpperCase'], [String.prototype, 'normalize'],
    [String.prototype, 'toLowerCase'], [String.prototype, 'toUpperCase'], [Number.prototype, 'toLocaleString'],
    [BigInt.prototype, 'toLocaleString'], [Date.prototype, 'getTimezoneOffset'], [Intl, 'Collator'],
    [Intl, 'NumberFormat'], [Intl, 'DateTimeFormat']];
  const kept = guards.map(([owner, name]) => owner[name]);
  let reads = 0;
  let boards;
  let failure = null;
  try {
    for (const [owner, name] of guards) {
      owner[name] = function guard() {
        reads += 1;
        throw new Error(`${name} was called`);
      };
    }
    try {
      boards = [rank(entries), rank(mixed(entries, 3)), rank(entries.toReversed())];
      for (const board of boards) {
        for (const row of board) {
          for (const size of [1, 2, 7, 48, 49, 100]) around(board, row.id, size);
        }
        around(board, 'nobody', 100);
      }
    } catch (error) {
      failure = error;
    }
  } finally {
    for (const [index, [owner, name]] of guards.entries()) owner[name] = kept[index];
  }
  assert.equal(failure, null);
  assert.equal(reads, 0);
  assert.equal(guards.every(([owner, name], index) => owner[name] === kept[index]), true);
  const plain = boardOf(entries);
  for (const board of boards) assert.equal(differs(board, plain), null);
  // The same entries give the same windows a second and a third time, and whatever order they come in.
  assert.deepEqual(everything(entries), expected);
  assert.deepEqual(everything(entries.toReversed()).sort(), everything(mixed(entries, 9)).sort());
  assert.deepEqual(everything(mixed(entries, 9)).sort(), expected.toSorted());
});

test('B2: the arguments are left as they were: frozen entries in a frozen list, frozen rows on a frozen board', () => {
  const entries = Object.freeze(members(150, 9).map((one) => Object.freeze(one)));
  const copy = entries.map((one) => ({ ...one }));
  const board = Object.freeze(rank(entries));
  for (const row of board) Object.freeze(row);
  const rows = [...board];
  const fields = board.map((row) => ({ ...row }));
  assert.equal(differs(board, boardOf(copy)), null);
  let count = 0;
  for (const id of [...copy.map((one) => one.id), 'nobody']) {
    for (let size = 1; size <= 100; size += 1) {
      const answer = around(board, id, size);
      const expected = seen(copy, id, size);
      if (answer.start !== expected.start || differs(answer.rows, expected.rows) !== null) {
        assert.fail(`${id}, size ${size}: start ${answer.start}`);
      }
      // The answer belongs to the caller: it is not frozen, and changing it changes no board.
      if (Object.isFrozen(answer) || Object.isFrozen(answer.rows)) assert.fail(`${id}, size ${size}: frozen`);
      answer.rows.length = 0;
      answer.start = -1;
      count += 1;
    }
  }
  assert.equal(count, 151 * 100);
  assert.deepEqual(entries, copy);
  assert.equal(entries.length, 150);
  assert.equal(board.length, 150);
  assert.equal(board.every((row, index) => row === rows[index]), true);
  assert.deepEqual(board, fields);
  assert.equal(differs(rank(entries), boardOf(copy)), null);
});

test('B2: nothing is kept between calls: an answer that is changed afterwards changes no later answer', () => {
  const entries = members(30, 5);
  const expected = boardOf(entries);
  const first = rank(entries);
  // The first board is turned round, cut short and written over.
  first.reverse();
  for (const row of first) Object.assign(row, { id: 'gone', points: 0n, since: 0, rank: -1, more: true });
  first.length = 3;
  const second = rank(entries);
  assert.equal(differs(second, expected), null);
  assert.equal(second.some((row) => first.includes(row)), false);
  assert.equal(second.every((row) => Object.keys(row).length === 4), true);
  // A window is turned round and cut short: the next one is whole, and the board is as it was.
  const id = second[10].id;
  const one = around(second, id, 5);
  one.rows.reverse();
  one.rows.pop();
  one.start = 25;
  const two = around(second, id, 5);
  assert.notEqual(two, one);
  assert.notEqual(two.rows, one.rows);
  assert.equal(two.start, 8);
  assert.equal(two.rows.length, 5);
  assert.equal(two.rows.every((row, place) => row === second[8 + place]), true);
  assert.equal(differs(second, expected), null);
  // Two boards in turns: no window of one shows a row of the other.
  const others = members(31, 6).map((one) => entry(`o${one.id}`, one.points, one.since));
  const third = rank(others);
  let count = 0;
  for (let round = 0; round < 30; round += 1) {
    for (const size of [1, 4, 30, 31, 100]) {
      const here = around(second, second[round].id, size);
      const there = around(third, third[round].id, size);
      const wanted = [seen(entries, second[round].id, size), seen(others, third[round].id, size)];
      assert.equal(here.start, wanted[0].start);
      assert.equal(differs(here.rows, wanted[0].rows), null);
      assert.equal(there.start, wanted[1].start);
      assert.equal(differs(there.rows, wanted[1].rows), null);
      assert.equal(here.rows.every((row) => second.includes(row)), true);
      assert.equal(there.rows.every((row) => third.includes(row)), true);
      // An id of one board is a stranger on the other.
      assert.equal(around(third, second[round].id, size).start, 0);
      count += 1;
    }
  }
  assert.equal(count, 150);
});

test('B2: nothing global is changed: the global object and the built-in prototypes hold what they held', () => {
  const owners = [globalThis, Object, Object.prototype, Array, Array.prototype, String, String.prototype, Number,
    Number.prototype, BigInt, BigInt.prototype, Function.prototype, Math, Set.prototype, Map.prototype,
    Symbol.prototype, Error.prototype, TypeError.prototype, RangeError.prototype, Reflect, JSON];
  /** Each owner's own keys with what stands behind them. */
  const state = () => owners.map((owner) => Reflect.ownKeys(owner).map((key) => {
    const { value, get, set, writable, enumerable, configurable } = Reflect.getOwnPropertyDescriptor(owner, key);
    return [key, value, get, set, writable, enumerable, configurable];
  }));
  const entries = touchy();
  // Looking at the global object makes Node load some of its own parts, which adds names of its own: a first look
  // that is thrown away, so that the two looks that count have nothing but the calls between them.
  state();
  const before = state();
  const board = rank(entries);
  const answers = [];
  for (const row of board) {
    for (let size = 1; size <= 100; size += 1) answers.push(around(board, row.id, size).start);
  }
  let refused = 0;
  for (const call of [() => rank(null), () => rank([null]), () => rank([entry('', 1n, 0)]),
    () => rank([entry('a', 1n, 0), entry('a', 1n, 0)]), () => rank(new Array(10001)), () => around(null, 'a', 1),
    () => around(board, 5, 1), () => around(board, 'a', 1.5), () => around(board, 'a', 0)]) {
    try {
      call();
    } catch {
      refused += 1;
    }
  }
  const after = state();
  assert.equal(refused, 9);
  assert.equal(answers.length, board.length * 100);
  assert.equal(after.length, before.length);
  for (const [number, keys] of before.entries()) {
    assert.equal(after[number].length, keys.length, `owner ${number}`);
    for (const [index, one] of keys.entries()) {
      const other = after[number][index];
      if (!one.every((part, place) => Object.is(part, other[place]))) {
        assert.fail(`owner ${number}: ${String(one[0])} is not what it was`);
      }
    }
  }
});
