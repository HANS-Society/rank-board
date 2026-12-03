import test from 'node:test';
import assert from 'node:assert/strict';
import { rank } from '../../src/rank.js';

const row = (id, points, since, place) => ({ id, points, since, rank: place });

test('points high to low; equal points share a rank, and the next rank skips', () => {
  const entries = [
    { id: 'a', points: 50n, since: 3 }, { id: 'b', points: 70n, since: 9 }, { id: 'd', points: 50n, since: 1 },
    { id: 'c', points: 50n, since: 1 }, { id: 'e', points: 10n, since: 0 },
  ];
  assert.deepEqual(rank(entries), [
    row('b', 70n, 9, 1), row('c', 50n, 1, 2), row('d', 50n, 1, 2), row('a', 50n, 3, 2), row('e', 10n, 0, 5),
  ]);
});

test('no entries, and one', () => {
  assert.deepEqual(rank([]), []);
  assert.deepEqual(rank([{ id: 'a', points: 5n, since: 9 }]), [row('a', 5n, 9, 1)]);
});

test('ids in code unit order, never a locale\'s', () => {
  const entries = ['b', 'aa', 'B', 'a'].map((id) => ({ id, points: 1n, since: 0 }));
  assert.deepEqual(rank(entries).map((r) => r.id), ['B', 'a', 'aa', 'b']);
});

test('points larger than a number can hold, exactly', () => {
  const big = 2n ** 64n;
  const entries = [{ id: 'x', points: big, since: 1 }, { id: 'y', points: big + 1n, since: 2 }];
  assert.deepEqual(rank(entries), [row('y', big + 1n, 2, 1), row('x', big, 1, 2)]);
});

test('new rows with four properties, and the entries left as they were', () => {
  const entry = Object.freeze({ id: 'a', points: 1n, since: 2, team: 'blue' });
  const entries = Object.freeze([entry]);
  const rows = rank(entries);
  assert.notEqual(rows, entries);
  assert.notEqual(rows[0], entry);
  assert.deepEqual(rows, [row('a', 1n, 2, 1)]);
});

test('the wrong kind of argument', () => {
  assert.throws(() => rank('a'), TypeError);
  assert.throws(() => rank([null]), TypeError);
  assert.throws(() => rank([{ id: 'a', points: 1, since: 0 }]), TypeError);
  assert.throws(() => rank([{ id: '', points: 1n, since: 0 }]), RangeError);
  assert.throws(() => rank([{ id: 'a', points: -1n, since: 0 }]), RangeError);
  assert.throws(() => rank([{ id: 'a', points: 1n, since: 0 }, { id: 'a', points: 2n, since: 1 }]), RangeError);
});
