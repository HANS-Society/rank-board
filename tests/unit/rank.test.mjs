import assert from 'node:assert/strict';
import test from 'node:test';
import { rank } from '../../src/rank.js';

test('list length precedes field types, which precede all range and duplicate checks', () => {
  const valid = { id: 'same', points: 1n, since: 0 };
  assert.throws(() => rank(new Array(10_001)), RangeError);
  assert.throws(() => rank([valid, valid, { ...valid, since: 0.5 }]), TypeError);
  assert.throws(() => rank([{ ...valid, points: -1n }, { ...valid, id: 42 }]), TypeError);
  assert.throws(() => rank([{ ...valid, id: '' }, , valid]), TypeError);
  assert.throws(() => rank([{ ...valid, since: Number.MAX_SAFE_INTEGER + 1 }]), RangeError);
});

test('ten thousand entries are admitted, including ties at the last rank', () => {
  const entries = Array.from({ length: 10_000 }, (_, index) => ({
    id: String(index), points: index < 2 ? 0n : 1n, since: index,
  }));
  const rows = rank(entries);
  assert.equal(rows.length, 10_000);
  assert.deepEqual(rows[0], { id: '2', points: 1n, since: 2, rank: 1 });
  assert.deepEqual(rows.at(-3), { id: '9999', points: 1n, since: 9999, rank: 1 });
  assert.deepEqual(rows.at(-2), { id: '0', points: 0n, since: 0, rank: 9999 });
  assert.deepEqual(rows.at(-1), { id: '1', points: 0n, since: 1, rank: 9999 });
});

test('id length and tie order use UTF-16 code units', () => {
  const face = '\u{1F600}';
  const privateUse = '\uE000';
  const longest = face.repeat(32);
  const entry = (id) => ({ id, points: 1n, since: Number.MAX_SAFE_INTEGER });
  const ids = [privateUse, longest, 'e\u0301', face, '\u00e9'];
  assert.deepEqual(rank(ids.map(entry)).map(row => row.id), ['e\u0301', '\u00e9', face, longest, privateUse]);
  assert.throws(() => rank([entry(longest + 'a')]), RangeError);
});

test('scores differing by one unit beyond floating point range get different ranks', () => {
  const high = 1n << 2048n;
  const entries = [
    { id: 'a', points: high - 1n, since: 0 },
    { id: 'z', points: high, since: Number.MAX_SAFE_INTEGER },
    { id: 'b', points: high, since: 0 },
    { id: 'c', points: high + 1n, since: Number.MAX_SAFE_INTEGER },
  ];
  assert.deepEqual(rank(entries).map(row => [row.id, row.rank]), [['c', 1], ['b', 2], ['z', 2], ['a', 4]]);
});

test('inherited and non-enumerable input fields produce fresh plain rows', () => {
  const extra = Symbol('team');
  const entry = Object.create({ id: '__proto__' });
  Object.defineProperty(entry, 'points', { value: 3n });
  Object.defineProperty(entry, 'since', { get: () => -0 });
  entry[extra] = 'blue';
  Object.freeze(entry);
  const entries = Object.freeze([entry]);
  const [first] = rank(entries);
  const [second] = rank(entries);
  assert.notEqual(first, entry);
  assert.notEqual(first, second);
  assert.equal(Object.getPrototypeOf(first), Object.prototype);
  assert.deepEqual(new Set(Reflect.ownKeys(first)), new Set(['id', 'points', 'since', 'rank']));
  assert.deepEqual(first, { id: '__proto__', points: 3n, since: -0, rank: 1 });
});
