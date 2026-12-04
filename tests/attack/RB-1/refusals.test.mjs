// RB-A1: what rank refuses (R1 to R5 of SPEC.md), the kind of error each time, and B1: the rule that comes first
// decides, and a rule about the entries is checked for every entry before the next rule is checked for any.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rank } from '../../../src/rank.js';
import { SAFE, entry } from './reference.mjs';

let conversions = 0;
const convert = () => {
  conversions += 1;
  return 'a';
};
/** A value that would turn into a string, a number or a bigint if anything asked it to. */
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

const good = (id = 'ok') => entry(id, 1n, 0);
const emoji = String.fromCodePoint(0x1f600);

// Entries that break R3. Some of them break R4 as well: R3 still decides.
const UNTYPED = [
  undefined, null, 0, 1, NaN, 'a', '', 1n, true, false, Symbol('a'), () => good(), Object.assign(() => 0, good()),
  {}, [], ['a', 1n, 0], Object.create(null), new Map([['id', 'a'], ['points', 1n], ['since', 0]]),
  { points: 1n, since: 0 }, entry(undefined, 1n, 0), entry(null, 1n, 0), entry(1, 1n, 0), entry(1n, 1n, 0),
  entry(true, 1n, 0), entry(Symbol('a'), 1n, 0), entry(['a'], 1n, 0), entry(new String('a'), 1n, 0),
  entry(sly(), 1n, 0), entry({}, 1n, 0),
  { id: 'a', since: 0 }, entry('a', undefined, 0), entry('a', null, 0), entry('a', 1, 0), entry('a', 1.5, 0),
  entry('a', '1', 0), entry('a', true, 0), entry('a', NaN, 0), entry('a', Infinity, 0), entry('a', Object(1n), 0),
  entry('a', [1n], 0), entry('a', sly(), 0),
  { id: 'a', points: 1n }, entry('a', 1n, undefined), entry('a', 1n, null), entry('a', 1n, '5'), entry('a', 1n, 5n),
  entry('a', 1n, 1.5), entry('a', 1n, 0.1), entry('a', 1n, -0.5), entry('a', 1n, Number.MIN_VALUE),
  entry('a', 1n, NaN), entry('a', 1n, Infinity), entry('a', 1n, -Infinity), entry('a', 1n, true),
  entry('a', 1n, new Number(5)), entry('a', 1n, [5]), entry('a', 1n, sly()), entry('a', 1n, 2 ** 52 - 0.5),
  entry('', 1, 0), entry(5, -1n, -1), entry('a', -1n, 1.5), entry('x'.repeat(65), 1n, '0'), entry('', -1n, NaN),
];

// Entries that keep R3 and break R4.
const OUTSIDE = [
  entry('', 1n, 0), entry('x'.repeat(65), 1n, 0), entry('x'.repeat(1000), 1n, 0), entry(emoji.repeat(33), 1n, 0),
  entry(`${'x'.repeat(64)} `, 1n, 0),
  entry('a', -1n, 0), entry('a', -(1n << 64n), 0), entry('a', -(10n ** 400n), 0),
  entry('a', 1n, -1), entry('a', 1n, -SAFE), entry('a', 1n, SAFE + 1), entry('a', 1n, 2 ** 53 + 2),
  entry('a', 1n, 1e21), entry('a', 1n, 1e300), entry('a', 1n, Number.MAX_VALUE), entry('a', 1n, -Number.MAX_VALUE),
  entry('a', 1n, Number.MIN_SAFE_INTEGER), entry('', -1n, -1),
];

test('R3: an entry or a field of the wrong type is a TypeError wherever it stands, and nothing is converted', () => {
  for (const [index, bad] of UNTYPED.entries()) {
    const lists = [[bad], [good(), bad], [bad, good()], [good('p'), bad, good('q')], [bad, bad],
      [good('p'), good('q'), good('r'), good('s'), bad]];
    for (const [position, list] of lists.entries()) {
      const actual = outcome(() => rank(list));
      if (actual !== 'TypeError') assert.fail(`entry ${index} of the untyped ones, list ${position}: ${actual}`);
    }
  }
  assert.equal(UNTYPED.length, 63);
  assert.equal(conversions, 0);
});

test('R4: a value outside its range is a RangeError wherever it stands', () => {
  for (const [index, bad] of OUTSIDE.entries()) {
    const lists = [[bad], [good(), bad], [bad, good()], [good('p'), bad, good('q')], [bad, bad]];
    for (const [position, list] of lists.entries()) {
      const actual = outcome(() => rank(list));
      if (actual !== 'RangeError') assert.fail(`entry ${index} of the ones outside, list ${position}: ${actual}`);
    }
  }
  assert.equal(OUTSIDE.length, 18);
});

test('B1: R3 on any entry decides before R4 or R5 on any other, whichever stands first in the list', () => {
  let count = 0;
  for (const [index, untyped] of UNTYPED.entries()) {
    for (const [position, outside] of OUTSIDE.entries()) {
      const lists = [[outside, untyped], [untyped, outside], [outside, good(), untyped], [outside, outside, untyped]];
      for (const list of lists) {
        const actual = outcome(() => rank(list));
        if (actual !== 'TypeError') assert.fail(`untyped ${index} with outside ${position}: ${actual}`);
        count += 1;
      }
    }
    // Two entries with the same id, in front of the entry of the wrong type and behind it.
    for (const list of [[good(), good(), untyped], [untyped, good(), good()], [good(), untyped, good()]]) {
      assert.equal(outcome(() => rank(list)), 'TypeError', `untyped ${index} with a second ok`);
      count += 1;
    }
  }
  assert.equal(count, 63 * 18 * 4 + 63 * 3);
  assert.equal(conversions, 0);
});

test('R5: the same id twice is a RangeError, however far apart; ids that only look the same are two ids', () => {
  const twice = [['a', 'a'], ['a', 'b', 'a'], ['b', 'a', 'a'], ['Ann', 'ann', 'Ann'], [' ', ' '], ['0', '1', '0'],
    [emoji, 'x', emoji], ['toString', 'constructor', 'toString'], ['valueOf', 'constructor', 'a', 'constructor'],
    ['x'.repeat(64), 'x'.repeat(64)]];
  for (const ids of twice) {
    assert.equal(outcome(() => rank(ids.map((id) => good(id)))), 'RangeError', ids.join(' '));
    // The second one differs in points and in time: it is still the same id.
    const list = ids.map((id, index) => entry(id, BigInt(index), index));
    assert.equal(outcome(() => rank(list)), 'RangeError', ids.join(' '));
  }
  const many = Array.from({ length: 5000 }, (_, index) => good(`m${index}`));
  assert.equal(outcome(() => rank([...many, good('m0')])), 'RangeError');
  assert.equal(outcome(() => rank([good('m4999'), ...many])), 'RangeError');
  assert.equal(outcome(() => rank(many)), 'answer');
  // An e with an acute accent, as one character and as two; a Latin a and a Cyrillic a; a word and an object's names.
  const acute = [String.fromCodePoint(0xe9), `e${String.fromCodePoint(0x301)}`];
  const alike = [['Ann', 'ann', 'ANN', 'Ann ', ' Ann'], ['1', '01', '1.0', '1e0', '+1'], acute,
    ['a', String.fromCodePoint(0x430)], ['constructor', 'toString', 'valueOf', 'hasOwnProperty', 'length', 'id'],
    ['x'.repeat(63), 'x'.repeat(64)], ['a', `a${String.fromCodePoint(0)}`], ['undefined', 'null', 'NaN', '0', '-0']];
  for (const ids of alike) {
    const rows = rank(ids.map((id) => good(id)));
    assert.equal(rows.length, ids.length);
    assert.deepEqual(rows.map((row) => row.id).sort(), [...ids].sort());
    assert.equal(rows.every((row) => row.rank === 1), true);
  }
});

test('R1 and R2 come first: what is not an array is a TypeError, 10,001 entries are a RangeError', () => {
  const full = Array.from({ length: 10000 }, (_, index) => good(`m${index}`));
  const listLike = { length: 1, 0: good() };
  const notArrays = [undefined, null, 'ab', '', 0, 1, 1n, true, Symbol('a'), {}, good(), listLike, new Set([good()]),
    new Map(), (function list() { return arguments; })(good()), [good()].values(), new Uint8Array(2), () => [], sly(),
    { length: 10001 }, { length: 0 }];
  for (const [index, value] of notArrays.entries()) {
    assert.equal(outcome(() => rank(value)), 'TypeError', `value ${index}`);
  }
  assert.equal(outcome(() => rank()), 'TypeError');
  assert.equal(outcome(() => rank(full)), 'answer');
  // One entry too many is a RangeError whatever the entries are: R2 comes before R3, R4 and R5.
  for (const extra of [good('one-more'), good('m0'), null, 5, entry('', -1n, -1), entry(5, 5, 5)]) {
    assert.equal(outcome(() => rank([...full, extra])), 'RangeError');
    assert.equal(outcome(() => rank(Array.from({ length: 10001 }, () => extra))), 'RangeError');
  }
  assert.equal(outcome(() => rank(new Array(10001))), 'RangeError');
  assert.equal(outcome(() => rank(new Array(4294967295))), 'RangeError');
  // At 10,000 the entries are looked at again: R3, then R4, then R5.
  assert.equal(outcome(() => rank(new Array(10000))), 'TypeError');
  assert.equal(outcome(() => rank([...full.slice(1), null])), 'TypeError');
  assert.equal(outcome(() => rank([entry('', 1n, 0), ...full.slice(2), entry('z', 1n, '0')])), 'TypeError');
  assert.equal(outcome(() => rank([...full.slice(1), entry('z', -1n, 0)])), 'RangeError');
  assert.equal(outcome(() => rank([...full.slice(1), good('m1')])), 'RangeError');
  assert.equal(conversions, 0);
});

test('the limits themselves are inside: ids of 1 and of 64, no points, the first and the last time', () => {
  const edges = [entry('x', 0n, 0), entry('y'.repeat(64), 0n, SAFE), entry(emoji.repeat(32), 0n, -0),
    entry(' ', 1n << 4096n, SAFE - 1), entry(String.fromCodePoint(0), 10n ** 400n, 1)];
  const rows = rank(edges);
  assert.deepEqual(rows.map((row) => row.rank), [1, 2, 3, 3, 3]);
  assert.deepEqual(rows.map((row) => row.id.length), [1, 1, 1, 64, 64]);
  assert.deepEqual(rows.map((row) => row.since), [SAFE - 1, 1, 0, -0, SAFE]);
  assert.equal(rows[0].points, 1n << 4096n);
  assert.equal(outcome(() => rank([entry('y'.repeat(65), 0n, 0)])), 'RangeError');
  assert.equal(outcome(() => rank([entry('x', 0n, SAFE + 1)])), 'RangeError');
  assert.equal(outcome(() => rank([entry('x', -1n, 0)])), 'RangeError');
});
