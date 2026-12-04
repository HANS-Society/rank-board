// RB-A2: what around gives back (the head of section 3 and A6 of SPEC.md) and what it leaves alone (A1 and B2): the
// board, its rows, the answers it gave before, the clock and the locale.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { around } from '../../../src/around.js';
import { boardOf, differs, windowOf } from './reference.mjs';

/** The head of section 3 and A6 on one answer. */
function shaped(answer, ranked) {
  assert.equal(Object.getPrototypeOf(answer) === Object.prototype, true);
  assert.equal(Reflect.ownKeys(answer).length, 2);
  assert.equal(Object.hasOwn(answer, 'start') && Object.hasOwn(answer, 'rows'), true);
  assert.equal(typeof answer.start === 'number' && Number.isInteger(answer.start) && answer.start >= 0, true);
  assert.equal(Object.is(answer.start, -0), false);
  assert.equal(Array.isArray(answer.rows), true);
  assert.notEqual(answer.rows, ranked);
  assert.equal(Object.keys(answer.rows).length, answer.rows.length);
  assert.equal(answer.rows.every((row, index) => row === ranked[answer.start + index]), true);
}

test('the answer is a new plain object with exactly start and rows, on every board and at every size', () => {
  let count = 0;
  for (const length of [0, 1, 2, 3, 10, 99, 100, 101, 300]) {
    const ranked = boardOf(length);
    for (const id of ['m0', 'm1', 'm50', `m${length - 1}`, `m${length}`, 'nobody', '']) {
      for (let size = 1; size <= 100; size += 1) {
        shaped(around(ranked, id, size), ranked);
        count += 1;
      }
    }
  }
  assert.equal(count, 9 * 7 * 100);
});

test('A6: rows is a new array each time, never the board, even when it holds every row or none', () => {
  for (const length of [0, 1, 5, 100]) {
    const ranked = boardOf(length);
    for (const size of [length || 1, 100]) {
      for (const id of ['m0', `m${length - 1}`, 'nobody']) {
        const first = around(ranked, id, size);
        const second = around(ranked, id, size);
        assert.equal(first.rows.length, Math.min(size, length));
        assert.notEqual(first.rows, ranked);
        assert.notEqual(first.rows, second.rows);
        assert.notEqual(first, second);
        assert.deepEqual(first, second);
        assert.equal(first.rows.every((row, index) => row === ranked[index] && row === second.rows[index]), true);
      }
    }
  }
});

test('B2: the board and its rows are left as they were, and changing an answer changes no later answer', () => {
  const ranked = boardOf(30);
  const rows = [...ranked];
  const texts = ranked.map((row) => `${row.id} ${row.points} ${row.since} ${row.rank}`);
  const first = around(ranked, 'm12', 7);
  assert.deepEqual([first.start, first.rows.length], [9, 7]);
  first.rows.reverse();
  first.rows.pop();
  first.rows.push({ id: 'm12' });
  first.start = 99;
  first.extra = true;
  assert.equal(ranked.length, 30);
  assert.equal(ranked.every((row, index) => row === rows[index]), true);
  assert.deepEqual(ranked.map((row) => `${row.id} ${row.points} ${row.since} ${row.rank}`), texts);
  assert.equal(ranked.every((row) => Reflect.ownKeys(row).length === 4), true);
  assert.equal(Object.isFrozen(ranked) || Object.isSealed(ranked), false);
  const second = around(ranked, 'm12', 7);
  assert.equal(differs(second, windowOf(ranked, 'm12', 7)), null);
  assert.deepEqual(second, { start: 9, rows: rows.slice(9, 16) });
  // A board and rows that cannot be changed at all are served the same way.
  const frozen = Object.freeze(boardOf(30).map((row) => Object.freeze(row)));
  for (let size = 1; size <= 100; size += 1) {
    for (const id of ['m0', 'm12', 'm29', 'nobody']) {
      assert.equal(differs(around(frozen, id, size), windowOf(frozen, id, size)), null);
    }
  }
});

test('A1: around reads the id of a row and nothing else of it, whatever else the row holds', () => {
  const read = new Set();
  const watch = (row) => new Proxy(row, {
    get(target, name, receiver) {
      read.add(name);
      return Reflect.get(target, name, receiver);
    },
    has(target, name) {
      read.add(name);
      return Reflect.has(target, name);
    },
    ownKeys(target) {
      read.add('the list of its properties');
      return Reflect.ownKeys(target);
    },
    getOwnPropertyDescriptor(target, name) {
      read.add(name);
      return Reflect.getOwnPropertyDescriptor(target, name);
    },
  });
  const ranked = boardOf(120).map(watch);
  for (const [id, size, start] of [['m0', 5, 0], ['m60', 5, 58], ['m119', 100, 20], ['nobody', 100, 0], ['m7', 1, 7]]) {
    const answer = around(ranked, id, size);
    assert.equal(answer.start, start);
    assert.equal(answer.rows.every((row, index) => row === ranked[start + index]), true);
  }
  assert.deepEqual([...read], ['id']);
  // Rows that are not what rank returns are not checked: only their id is asked for.
  const loud = () => {
    throw new Error('a field other than id was read');
  };
  const odd = [{ id: 'a', get points() { return loud(); }, get rank() { return loud(); } }, Object.freeze({ id: 'b' }),
    Object.assign(Object.create(null), { id: 'c' }), Object.assign([], { id: 'd' }), Object.create({ id: 'e' }),
    Object.assign(() => 0, { id: 'f' }), { id: 'g', rank: 'first', points: 'many', since: null }];
  for (const [index, row] of odd.entries()) {
    assert.deepEqual(around(odd, row.id, 1), { start: index, rows: [row] });
    assert.equal(differs(around(odd, row.id, 4), windowOf(odd, row.id, 4)), null);
  }
});

test('B2: no clock, no locale, no random source: the same windows with all of them switched off', () => {
  const point = (...codes) => String.fromCodePoint(...codes);
  const ids = ['a', 'B', 'b', 'A', point(0xe9), `e${point(0x301)}`, 'i', 'I', point(0x130), point(0x131), point(0xdf),
    'ss', 'SS', '10', '9'];
  const ranked = boardOf(ids.length, (index) => ids[index]);
  const calls = [];
  for (const id of [...ids, 'nobody', 'E', point(0x1e9e)]) {
    for (const size of [1, 2, 3, 8, 100]) calls.push([id, size]);
  }
  const expected = calls.map(([id, size]) => windowOf(ranked, id, size));
  const consulted = [];
  const owners = [[Date, 'now'], [Math, 'random'], [String.prototype, 'localeCompare'],
    [String.prototype, 'toLocaleLowerCase'], [String.prototype, 'toLocaleUpperCase'], [String.prototype, 'normalize'],
    [Number.prototype, 'toLocaleString']];
  if (typeof Intl === 'object') owners.push([Intl, 'Collator'], [Intl, 'NumberFormat'], [Intl, 'DateTimeFormat']);
  const saved = owners.map(([owner, name]) => [owner, name, Object.getOwnPropertyDescriptor(owner, name)]);
  let during;
  try {
    for (const [owner, name] of saved) {
      const value = () => {
        consulted.push(name);
        throw new Error(`${name} was called`);
      };
      Object.defineProperty(owner, name, { value, configurable: true, writable: true });
    }
    during = calls.map(([id, size]) => around(ranked, id, size));
  } finally {
    for (const [owner, name, descriptor] of saved) Object.defineProperty(owner, name, descriptor);
  }
  assert.deepEqual(consulted, []);
  for (const [index, answer] of during.entries()) assert.equal(differs(answer, expected[index]), null, `${index}`);
  assert.equal(calls.length, 18 * 5);
});

test('the same call gives the same window, whatever was asked before it and however often', () => {
  const ranked = boardOf(64);
  const calls = [];
  for (const id of ['m0', 'm1', 'm31', 'm32', 'm62', 'm63', 'nobody']) {
    for (const size of [1, 2, 7, 64, 65, 100]) calls.push([id, size]);
  }
  const expected = calls.map(([id, size]) => windowOf(ranked, id, size));
  for (const order of [calls, calls.toReversed(), [...calls, ...calls, ...calls]]) {
    for (const [id, size] of order) {
      const wanted = expected[calls.findIndex((call) => call[0] === id && call[1] === size)];
      assert.equal(differs(around(ranked, id, size), wanted), null);
    }
  }
  // A board that grows between two calls is read anew each time.
  const growing = boardOf(3);
  assert.deepEqual(around(growing, 'late', 2).start, 0);
  growing.push({ id: 'late' }, { id: 'later' });
  assert.deepEqual(around(growing, 'late', 2), { start: 2, rows: [growing[2], growing[3]] });
});

test('A1: whatever Array.isArray calls an array is a board: a subclass, a proxy, a frozen or a sealed array', () => {
  class Board extends Array {}
  const plain = boardOf(25);
  const boards = [Board.from(plain), new Proxy([...plain], {}), Object.freeze([...plain]), Object.seal([...plain])];
  for (const ranked of boards) {
    assert.equal(Array.isArray(ranked), true);
    for (const id of ['m0', 'm12', 'm24', 'nobody']) {
      for (const size of [1, 4, 5, 25, 26, 100]) {
        const answer = around(ranked, id, size);
        assert.equal(differs(answer, windowOf(plain, id, size)), null);
        shaped(answer, ranked);
      }
    }
  }
});
