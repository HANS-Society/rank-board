// RB-A1: the order (R6) and the rank (R7) of SPEC.md, on entries the public tests do not try. rank is compared with
// R6 to R8 put into code a second time (reference.mjs), where nothing is sorted. Characters outside ASCII are built
// from their code points, so this file holds none of them.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rank } from '../../../src/rank.js';
import { SAFE, arrangements, before, board, differs, entry } from './reference.mjs';

/** Compares one answer of rank with R6 to R8. */
function check(entries, label) {
  const fault = differs(rank(entries), board(entries));
  if (fault !== null) assert.fail(`${label}: ${fault}`);
}

test('every list of up to 4 entries over three scores and two times is ordered and ranked as R6 and R7 say', () => {
  const states = [];
  for (const points of [0n, 1n, 2n]) {
    for (const since of [0, 5]) states.push([points, since]);
  }
  let count = 0;
  for (const ids of [['b', 'a', 'B', 'aa'], ['a', 'aa', 'b', 'B'], ['10', '9', '1', '09']]) {
    let lists = [[]];
    for (let length = 1; length <= 4; length += 1) {
      const next = [];
      for (const list of lists) {
        for (const [points, since] of states) next.push([...list, entry(ids[length - 1], points, since)]);
      }
      for (const list of next) {
        check(list, list.map((one) => `${one.id}:${one.points}:${one.since}`).join(' '));
        count += 1;
      }
      lists = next;
    }
  }
  assert.equal(count, 3 * (6 + 36 + 216 + 1296));
});

test('the order the entries are given in never matters: every arrangement of six gives the same board', () => {
  const entries = [entry('a', 50n, 3), entry('b', 70n, 9), entry('d', 50n, 1), entry('c', 50n, 1), entry('e', 10n, 0),
    entry('B', 70n, 9)];
  const expected = [['B', 1], ['b', 1], ['c', 3], ['d', 3], ['a', 3], ['e', 6]];
  let count = 0;
  for (const arranged of arrangements(entries)) {
    const rows = rank(arranged);
    assert.deepEqual(rows.map((row) => [row.id, row.rank]), expected);
    count += 1;
  }
  assert.equal(count, 720);
});

test('R7: a rank is 1 plus the rows with more points, whatever the times and the ids are', () => {
  const patterns = [
    [[5, 5, 5], [1, 1, 1]], [[9, 5, 5, 1], [1, 2, 2, 4]], [[9, 9, 5], [1, 1, 3]], [[9, 8, 7], [1, 2, 3]],
    [[9, 9, 9, 9, 1], [1, 1, 1, 1, 5]], [[3, 2, 2, 2, 1, 1, 0], [1, 2, 2, 2, 5, 5, 7]], [[0, 0], [1, 1]],
    [[7, 7, 6, 6, 5, 5], [1, 1, 3, 3, 5, 5]], [[4, 3, 3, 3, 3, 3, 3, 2], [1, 2, 2, 2, 2, 2, 2, 8]],
  ];
  for (const [scores, ranks] of patterns) {
    const size = scores.length;
    // Three ways to hand out times and ids: with the scores, against them, and all at the same time.
    const ways = [(index) => [`m${index}`, index], (index) => [`m${size - index}`, SAFE - index], () => ['', 7]];
    for (const [number, way] of ways.entries()) {
      const entries = scores.map((score, index) => {
        const [id, since] = way(index);
        return entry(id === '' ? `x${(index * 11) % size}` : id, BigInt(score), since);
      });
      for (const given of [entries, entries.toReversed()]) {
        const rows = rank(given);
        assert.deepEqual(rows.map((row) => Number(row.points)), scores, `way ${number}`);
        assert.deepEqual(rows.map((row) => row.rank), ranks, `way ${number}`);
        assert.equal(rows.every((row) => typeof row.rank === 'number'), true);
      }
    }
  }
});

test('points are compared as bigints: scores a number cannot tell apart are not tied, equal ones are', () => {
  for (const base of [1n << 53n, 1n << 64n, 10n ** 30n, 1n << 1024n, 10n ** 400n]) {
    assert.equal(Number(base + 1n), Number(base));
    // Ten scores from base + 9 down to base, given in a mixed order, with times and ids against the scores.
    const steps = [3n, 9n, 0n, 7n, 1n, 8n, 2n, 6n, 4n, 5n];
    const entries = steps.map((step) => entry(`m${step}`, base + step, Number(step)));
    const rows = rank(entries);
    assert.deepEqual(rows.map((row) => row.points - base), [9n, 8n, 7n, 6n, 5n, 4n, 3n, 2n, 1n, 0n]);
    assert.deepEqual(rows.map((row) => row.rank), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    // The same score built two ways is one score: the rank is shared and the next one skips.
    const tied = [entry('late', base + 1n, 9), entry('low', base, 0), entry('early', base * 2n - base + 1n, 1),
      entry('top', base + 2n, 5)];
    assert.deepEqual(rank(tied).map((row) => [row.id, row.rank]), [['top', 1], ['early', 2], ['late', 2], ['low', 4]]);
    check([...entries, ...tied], `base ${base}`);
  }
});

test('since is compared as it is over its whole range, from 0 to the largest safe integer', () => {
  const times = [0, 1, 2, 2 ** 31 - 1, 2 ** 31, 2 ** 31 + 1, 2 ** 32 - 1, 2 ** 32, 2 ** 32 + 1, 2 ** 52, 2 ** 52 + 1,
    SAFE - 2 ** 32, SAFE - 2 ** 31, SAFE - 2, SAFE - 1, SAFE];
  // The ids run against the times, so a board ordered by id alone would be the other way round.
  const entries = times.map((since, index) => entry(`m${String(99 - index)}`, 7n, since));
  assert.deepEqual(rank(entries.toReversed()).map((row) => row.since), times);
  let count = 0;
  for (const early of entries) {
    for (const late of entries) {
      if (early.since >= late.since) continue;
      for (const given of [[early, late], [late, early]]) {
        const rows = rank(given);
        if (rows[0].since !== early.since || rows[1].since !== late.since) {
          assert.fail(`${early.since} is not above ${late.since}`);
        }
        assert.deepEqual([rows[0].rank, rows[1].rank], [1, 1]);
        count += 1;
      }
    }
  }
  assert.equal(count, 16 * 15);
  // A time of -0 is the time 0: the two tie, the ids decide, and each row keeps the time of its entry.
  const zeros = rank([entry('b', 1n, -0), entry('a', 1n, 0), entry('c', 1n, -0)]);
  assert.deepEqual(zeros.map((row) => row.id), ['a', 'b', 'c']);
  assert.deepEqual(zeros.map((row) => Object.is(row.since, -0)), [false, true, true]);
});

test('ids are ordered by their code units: no locale, no case folding, no numbers read out of them', () => {
  const point = (...codes) => String.fromCodePoint(...codes);
  // In the order of their code units. After the ASCII ids: a with a diaeresis and e with an acute accent, one
  // character each, a Cyrillic a, a lone high surrogate, an emoji (a surrogate pair) alone and with an a after it,
  // a lone low surrogate, a private use character, a fullwidth A and the last code unit.
  const ordered = [' ', ' a', '!', '-1', '0', '00', '01', '1', '10', '100', '2', '9', 'A', 'B', 'Z', '_', 'a', 'a ',
    'a0', 'aA', 'aa', 'ab', 'b', `e${point(0x301)}`, 'f', 'z', 'zz', '~', point(0xe4), point(0xe9), point(0x430),
    point(0xd800), point(0x1f600), point(0x1f600, 0x61), point(0xdc00), point(0xe000), point(0xff21), point(0xffff)];
  for (let index = 1; index < ordered.length; index += 1) {
    assert.equal(before(ordered[index - 1], ordered[index]), true, `${index}`);
  }
  const entries = ordered.map((id) => entry(id, 3n, 4));
  for (const given of [entries, entries.toReversed(), [...entries.slice(19), ...entries.slice(0, 19)]]) {
    const rows = rank(given);
    assert.deepEqual(rows.map((row) => row.id), ordered);
    assert.equal(rows.every((row) => row.rank === 1), true);
  }
  let count = 0;
  for (let low = 0; low < ordered.length; low += 1) {
    for (let high = low + 1; high < ordered.length; high += 1) {
      for (const given of [[entries[low], entries[high]], [entries[high], entries[low]]]) {
        const rows = rank(given);
        if (rows[0].id !== ordered[low] || rows[1].id !== ordered[high]) assert.fail(`ids ${low} and ${high}`);
        count += 1;
      }
    }
  }
  assert.equal(count, 38 * 37);
});
