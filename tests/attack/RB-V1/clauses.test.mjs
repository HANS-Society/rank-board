// RB-V1: the clauses of sections 1 to 3 of SPEC.md once more, on the code as it stands after the attack round, by
// other roads than the attack tests took: every short list out of a pool of entries, good and bad; boards of some of
// the members next to the board of all; entries that are objects of every kind.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { around } from '../../../src/around.js';
import { rank } from '../../../src/rank.js';
import {
  SAFE, boardOf, differs, ends, entry, faultOf, members, mixed, outcome, run, verdict, windowVerdict,
} from './reference.mjs';

let conversions = 0;
const convert = () => {
  conversions += 1;
  return 'a';
};
/** A value that would turn into a string, a number or a bigint if anything asked it to. */
const sly = () => ({ valueOf: convert, toString: convert, [Symbol.toPrimitive]: convert });

const POOL = [
  // Four that rank takes when each stands alone. The first two have the same id.
  entry('a', 5n, 1), entry('a', 6n, 0), entry('b', 5n, 1), entry('B', 0n, SAFE),
  // Seven that break R3. The last two break R4 as well.
  null, 'a', entry(7, 5n, 1), entry('c', 5, 1), entry('c', 5n, 1.5), entry('c', -1n, sly()), entry('', -1n, '1'),
  // Six that keep R3 and break R4.
  entry('', 5n, 1), entry('x'.repeat(65), 5n, 1), entry('c', -1n, 1), entry('c', 5n, -1), entry('c', 5n, SAFE + 1),
  entry('a', -5n, -5),
];

test('B1, R1 to R5: every list of up to four out of 17 entries, good and bad, goes by the first broken rule', () => {
  const counts = { answer: 0, TypeError: 0, RangeError: 0 };
  let lists = [[]];
  for (let length = 0; length <= 4; length += 1) {
    for (const list of lists) {
      const expected = verdict(list);
      const actual = outcome(() => rank(list));
      if (actual !== expected) {
        const which = list.map((one) => POOL.indexOf(one)).join(' ');
        assert.fail(`entries ${which} of the pool: ${actual}, not ${expected}`);
      }
      if (expected === 'answer') assert.equal(differs(rank(list), boardOf(list)), null);
      counts[expected] += 1;
    }
    if (length < 4) lists = lists.flatMap((list) => POOL.map((one) => [...list, one]));
  }
  // Of the 88,741 lists, 11,111 hold none of the seven that break R3, and 27 of those break nothing at all: the
  // empty list, 4 of one entry, 10 of two and 12 of three.
  assert.deepEqual(counts, { answer: 27, TypeError: 88741 - 11111, RangeError: 11111 - 27 });
  assert.equal(conversions, 0);
});

test('B1, A1 to A3: every mix of a board, an id and a size, good and bad, goes by the first broken rule', () => {
  const board = rank(members(7, 3));
  const row = board[2];
  const boards = [board, [], rank([]), null, undefined, 'm1', 7, { length: 1, 0: row }, new Set(board), board.values(),
    sly()];
  const ids = [row.id, '', 'nobody', 'x'.repeat(65), undefined, null, 5, 5n, true, [row.id], new String(row.id), sly(),
    Symbol('m1')];
  const sizes = [1, 2, 7, 8, 100, 1e2, 0, -0, -1, 101, 1000, 2 ** 53, -(2 ** 53), Number.MAX_VALUE, -Number.MAX_VALUE,
    1.5, 99.5, 100.5, 0.5, Number.MIN_VALUE, NaN, Infinity, -Infinity, '3', 3n, null, undefined, true, [3],
    new Number(3), sly()];
  const counts = { answer: 0, TypeError: 0, RangeError: 0 };
  for (const [first, ranked] of boards.entries()) {
    for (const [second, id] of ids.entries()) {
      for (const [third, size] of sizes.entries()) {
        const expected = windowVerdict(ranked, id, size);
        const actual = outcome(() => around(ranked, id, size));
        if (actual !== expected) assert.fail(`board ${first}, id ${second}, size ${third}: ${actual}, not ${expected}`);
        counts[expected] += 1;
        if (expected !== 'answer') continue;
        const answer = around(ranked, id, size);
        const [start, stop] = ends(ranked.length, ranked.findIndex((one) => one.id === id), size);
        assert.equal(answer.start, start);
        assert.equal(answer.rows.length, stop - start);
        assert.equal(answer.rows.every((one, place) => one === ranked[start + place]), true);
      }
    }
  }
  // 3 boards, 4 ids and 6 sizes are good; 9 more sizes are integers outside 1 to 100.
  assert.deepEqual(counts, { answer: 3 * 4 * 6, TypeError: 11 * 13 * 31 - 3 * 4 * 15, RangeError: 3 * 4 * 9 });
  assert.equal(conversions, 0);
});

test('R6, R7: a board of some of the members keeps their order on the board of all, and counts its own ranks', () => {
  const entries = members(40, 77);
  const whole = rank(entries);
  const place = new Map(whole.map((row, index) => [row.id, index]));
  let count = 0;
  for (let round = 0; round < 300; round += 1) {
    const picks = run(entries.length, 3, 1000 + round);
    const some = entries.filter((_, index) => picks[index] !== 0);
    const gone = entries.filter((_, index) => picks[index] === 0);
    const part = rank(mixed(some, round + 1));
    assert.equal(part.length, some.length);
    for (let index = 0; index < part.length; index += 1) {
      const row = part[index];
      const full = whole[place.get(row.id)];
      assert.notEqual(row, full);
      assert.deepEqual([row.points, row.since], [full.points, full.since]);
      if (index > 0 && place.get(part[index - 1].id) > place.get(row.id)) {
        assert.fail(`round ${round}: ${part[index - 1].id} and ${row.id} changed places`);
      }
      // Each member left out who has more points is one place less in the rank.
      assert.equal(row.rank, full.rank - gone.filter((one) => one.points > row.points).length);
      count += 1;
    }
  }
  assert.equal(count > 6000, true);
});

test('R6, R7: more points or a later time for all changes no place; one point more lifts one member alone', () => {
  const entries = members(60, 31);
  const board = rank(entries);
  const ids = board.map((row) => row.id);
  const ranks = board.map((row) => row.rank);
  for (const extra of [1n, 1n << 53n, 10n ** 30n]) {
    const lifted = rank(entries.map((one) => entry(one.id, one.points + extra, one.since)));
    assert.deepEqual(lifted.map((row) => row.id), ids);
    assert.deepEqual(lifted.map((row) => row.rank), ranks);
    assert.deepEqual(lifted.map((row) => row.points - extra), board.map((row) => row.points));
  }
  for (const later of [1, 2 ** 32, SAFE - 2]) {
    const moved = rank(entries.map((one) => entry(one.id, one.points, one.since + later)));
    assert.deepEqual(moved.map((row) => row.id), ids);
    assert.deepEqual(moved.map((row) => row.rank), ranks);
    assert.deepEqual(moved.map((row) => row.since - later), board.map((row) => row.since));
  }
  for (const mine of entries) {
    const raised = rank(entries.map((one) => (one === mine ? entry(one.id, one.points + 1n, one.since) : one)));
    // The others stand as they stood.
    const others = raised.filter((row) => row.id !== mine.id).map((row) => row.id);
    assert.deepEqual(others, ids.filter((id) => id !== mine.id));
    const at = raised.findIndex((row) => row.id === mine.id);
    assert.equal(at <= ids.indexOf(mine.id), true);
    assert.equal(raised[at].rank, 1 + entries.filter((one) => one.points > mine.points + 1n).length);
    // Whoever was tied with the member is below them now.
    const tied = raised.findIndex((row) => row.points === mine.points);
    assert.equal(tied === -1 || tied > at, true);
  }
});

test('R3, R8: an entry may be any kind of object; its row is plain, has four fields, and the window shows it', () => {
  class Member {
    constructor(name, score, at) {
      Object.assign(this, { name, score, at });
    }

    get id() {
      return this.name;
    }

    get points() {
      return this.score;
    }

    get since() {
      return this.at;
    }
  }
  const hidden = Object.defineProperties({}, {
    id: { get: () => 'hidden' }, points: { get: () => 4n }, since: { get: () => 2 },
  });
  const kinds = [
    [new Member('class', 4n, 1), entry('class', 4n, 1)],
    [Object.assign(Object.create(null), entry('bare', 3n, 1)), entry('bare', 3n, 1)],
    [Object.assign([], entry('list', 3n, 2)), entry('list', 3n, 2)],
    [Object.assign(new Map(), entry('map', 4n, 0)), entry('map', 4n, 0)],
    [Object.assign(new Date(0), entry('date', 4n, 1)), entry('date', 4n, 1)],
    [Object.assign(new String('text'), entry('string', 2n, 0)), entry('string', 2n, 0)],
    [Object.freeze(entry('frozen', 2n, 5)), entry('frozen', 2n, 5)],
    [Object.create(entry('child', 9n, 9)), entry('child', 9n, 9)],
    [new Proxy(entry('proxy', 9n, 8), {}), entry('proxy', 9n, 8)],
    [hidden, entry('hidden', 4n, 2)],
    [{ ...entry('extra', 1n, 1), rank: 99, place: 0, start: 5, rows: [], [Symbol('note')]: 1 },
      entry('extra', 1n, 1)],
    [{ ...entry('wrong', 9n, 9), rank: 'first', toJSON: () => 'x', valueOf: () => 0 }, entry('wrong', 9n, 9)],
  ];
  const given = kinds.map(([one]) => one);
  const plain = kinds.map(([, one]) => one);
  for (const list of [given, given.toReversed(), mixed(given, 2)]) {
    const board = rank(list);
    assert.equal(differs(board, boardOf(plain)), null);
    for (const [index, row] of board.entries()) {
      assert.equal(Object.getPrototypeOf(row), Object.prototype);
      assert.deepEqual(Reflect.ownKeys(row).sort(), ['id', 'points', 'rank', 'since']);
      assert.equal(typeof row.rank, 'number');
      assert.equal(list.includes(row), false);
      for (const size of [1, 2, 5, 12, 13, 100]) {
        assert.equal(faultOf(board, index, size, around(board, row.id, size)), null);
      }
    }
    // The rows given back as entries: the rank a row carries is not copied, it is counted again.
    const again = rank(board.map((row) => ({ ...row, rank: -row.rank })));
    assert.equal(differs(again, boardOf(plain)), null);
    assert.equal(differs(rank(board), boardOf(plain)), null);
    assert.equal(rank(board).some((row, index) => row === board[index]), false);
  }
});
