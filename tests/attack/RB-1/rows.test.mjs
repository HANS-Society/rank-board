// RB-A1: R8 and B2 of SPEC.md: what a row is, whatever its entry was, and what rank leaves alone: its argument, the
// answers it gave before, the clock and the locale.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rank } from '../../../src/rank.js';
import { SAFE, board, differs, entry, mixed } from './reference.mjs';

const NAMES = ['id', 'points', 'since', 'rank'];

class Member {
  constructor(id, points, since) {
    this.id = id;
    this.points = points;
    this.since = since;
    this.team = 'blue';
  }

  get rank() {
    return 99;
  }

  toJSON() {
    return 'a member';
  }
}

class Lazy {
  get id() {
    return 'lazy';
  }

  get points() {
    return 4n;
  }

  get since() {
    return 2;
  }
}

/** Ten entries of ten kinds. Each call builds them anew. */
function kinds() {
  const hidden = Object.defineProperties({}, { id: { value: 'hidden' }, points: { value: 6n }, since: { value: 8 } });
  return [
    new Proxy(entry('proxy', 0n, 0), {}),
    Object.assign([], entry('list', 1n, 5)),
    new Member('member', 1n, 4),
    Object.assign(new Date(0), entry('date', 1n, 4)),
    { ...entry('tagged', 2n, 9), [Symbol('team')]: 'red', rank: 'first', 0: 'zero' },
    Object.assign(Object.create(null), entry('bare', 3n, 3)),
    new Lazy(),
    Object.create(entry('heir', 5n, 1)),
    Object.freeze({ ...entry('frozen', 5n, 0), rank: 7, extra: [1] }),
    hidden,
  ];
}

/** R8 on one answer: every row is a new plain object with exactly the four properties, and is no entry. */
function plain(rows, entries) {
  for (const row of rows) {
    assert.equal(Object.getPrototypeOf(row) === Object.prototype, true);
    assert.equal(Reflect.ownKeys(row).length, 4);
    assert.equal(NAMES.every((name) => Object.hasOwn(row, name)), true);
    assert.equal(typeof row.id === 'string' && typeof row.points === 'bigint' && Number.isInteger(row.since), true);
    assert.equal(typeof row.rank === 'number' && Number.isInteger(row.rank) && row.rank >= 1, true);
    assert.equal(entries.includes(row), false);
  }
}

test('R8: a row is a new plain object with exactly id, points, since and rank, whatever kind its entry was', () => {
  const entries = kinds();
  const rows = rank(entries);
  plain(rows, entries);
  assert.equal(differs(rows, board(entries)), null);
  assert.deepEqual(rows.map((row) => [row.id, row.rank]), [['hidden', 1], ['frozen', 2], ['heir', 2], ['lazy', 4],
    ['bare', 5], ['tagged', 6], ['date', 7], ['member', 7], ['list', 7], ['proxy', 10]]);
  assert.deepEqual(rows[5], { id: 'tagged', points: 2n, since: 9, rank: 6 });
  assert.equal(JSON.stringify(rows.map((row) => ({ ...row, points: String(row.points) }))).includes('blue'), false);
});

test('R8: a rank that an entry brings along is not copied: ranked rows can be ranked again', () => {
  const entries = mixed(Array.from({ length: 60 }, (_, index) => entry(`m${index}`, BigInt(index % 7), index % 4)));
  const rows = rank(entries);
  const again = rank(rows);
  plain(again, rows);
  assert.deepEqual(again, rows);
  // Ranks that are wrong, or no ranks at all, on the way in: the same board on the way out.
  for (const wrong of [1, 0, -5, 61, 1.5, NaN, '1', null, 7n]) {
    const lied = mixed(rows.map((row) => ({ ...row, rank: wrong })), 99);
    assert.deepEqual(rank(lied), rows);
  }
  assert.deepEqual(rank(rows.toReversed()), rows);
  assert.deepEqual(rank(rank(rank(entries))), rows);
});

test('B2: the entries are left as they were, in their places, whether rank answers or refuses', () => {
  const lists = [kinds, () => mixed(Array.from({ length: 300 }, (_, index) => entry(`m${index}`, BigInt(index), 5))),
    () => [...kinds(), null], () => [...kinds(), entry('', 1n, 0)], () => [...kinds(), entry('bare', 9n, 9)],
    () => [entry('z', 1n, 0), entry('y', 2n, 0), entry('x', 3n, 0)]];
  for (const [index, build] of lists.entries()) {
    const entries = build();
    const members = [...entries];
    const twin = build();
    let refused = false;
    try {
      rank(entries);
    } catch {
      refused = true;
    }
    assert.equal(refused, index >= 2 && index <= 4);
    assert.equal(entries.length, members.length);
    assert.equal(entries.every((one, place) => one === members[place]), true);
    for (const [place, one] of entries.entries()) {
      if (one === null) continue;
      assert.deepEqual(Reflect.ownKeys(one).length, Reflect.ownKeys(twin[place]).length);
      assert.deepEqual([one.id, one.points, one.since, one.rank], [twin[place].id, twin[place].points,
        twin[place].since, twin[place].rank]);
      assert.equal(Object.getPrototypeOf(one) === Object.getPrototypeOf(twin[place]) || place === 7, true);
    }
  }
  const frozen = Object.freeze([Object.freeze(entry('b', 1n, 2)), Object.freeze(entry('a', 2n, 1))]);
  const expected = [{ id: 'a', points: 2n, since: 1, rank: 1 }, { id: 'b', points: 1n, since: 2, rank: 2 }];
  assert.deepEqual(rank(frozen), expected);
  assert.deepEqual(frozen.map((one) => one.id), ['b', 'a']);
});

test('R8 and B2: an answer is new every time, and changing one changes no later answer', () => {
  const entries = [entry('b', 1n, 2), entry('a', 2n, 1), entry('c', 1n, 2)];
  const expected = [{ id: 'a', points: 2n, since: 1, rank: 1 }, { id: 'b', points: 1n, since: 2, rank: 2 },
    { id: 'c', points: 1n, since: 2, rank: 2 }];
  const first = rank(entries);
  const second = rank(entries);
  assert.notEqual(first, second);
  assert.notEqual(first, entries);
  assert.equal(first.every((row, index) => row !== second[index] && !entries.includes(row)), true);
  first[0].rank = 99;
  first[1].id = 'changed';
  first[2].points = -1n;
  first.reverse();
  first.pop();
  assert.deepEqual(second, expected);
  assert.deepEqual(rank(entries), expected);
  assert.deepEqual(entries, [entry('b', 1n, 2), entry('a', 2n, 1), entry('c', 1n, 2)]);
  const none = [];
  assert.notEqual(rank(none), none);
  assert.notEqual(rank(none), rank(none));
  assert.deepEqual(rank(none), []);
  assert.equal(none.length, 0);
  const sorted = [entry('a', 2n, 1), entry('b', 1n, 2)];
  assert.notEqual(rank(sorted), sorted);
  assert.notEqual(rank(sorted)[0], sorted[0]);
});

test('B2: no clock and no locale: the board is the same with the locale methods and the clock switched off', () => {
  const point = (...codes) => String.fromCodePoint(...codes);
  // Ids that a locale would order another way: capitals, accents, a dotted capital I and a dotless i, a sharp s.
  const ids = ['a', 'B', 'b', 'A', 'z', 'Z', point(0xe4), point(0xe9), `e${point(0x301)}`, 'i', 'I', point(0x130),
    point(0x131), point(0xdf), 'ss', '10', '9', point(0x1f600), point(0xe000)];
  const entries = ids.map((id, index) => entry(id, BigInt(index % 2), index % 3));
  const expected = board(entries);
  const consulted = [];
  const owners = [[Date, 'now'], [Math, 'random'], [String.prototype, 'localeCompare'],
    [String.prototype, 'toLocaleLowerCase'], [String.prototype, 'toLocaleUpperCase'], [String.prototype, 'normalize'],
    [Number.prototype, 'toLocaleString'], [BigInt.prototype, 'toLocaleString']];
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
    during = [rank(entries), rank(entries.toReversed()), rank(mixed(entries))];
  } finally {
    for (const [owner, name, descriptor] of saved) Object.defineProperty(owner, name, descriptor);
  }
  assert.deepEqual(consulted, []);
  for (const rows of during) assert.equal(differs(rows, expected), null);
  assert.equal(differs(rank(entries), expected), null);
});

test('R1: whatever Array.isArray calls an array is a list of entries: a subclass, a proxy, no prototype at all', () => {
  class Members extends Array {}
  const entries = mixed(Array.from({ length: 40 }, (_, index) => entry(`m${index}`, BigInt(index % 5), SAFE - index)));
  const expected = board(entries);
  const bare = Object.setPrototypeOf([...entries], null);
  const holder = new Proxy([...entries], {});
  for (const list of [Members.from(entries), bare, holder, Object.freeze([...entries]), Object.seal([...entries])]) {
    assert.equal(Array.isArray(list), true);
    const rows = rank(list);
    assert.equal(Array.isArray(rows), true);
    assert.equal(differs(rows, expected), null);
    plain(rows, entries);
  }
});
