// RB-A1: long boards, up to the 10,000 entries that R2 of SPEC.md allows. An answer is checked as R6 to R8 word it:
// every entry has its row, each row stands above the next one, and a rank is 1 plus the rows with more points.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rank } from '../../../src/rank.js';
import { SAFE, above, board, differs, entry, mixed, run } from './reference.mjs';

/** R6, R7 and R8 on one answer, in one pass over its rows. */
function verify(entries, rows) {
  assert.equal(Array.isArray(rows), true);
  assert.equal(rows.length, entries.length);
  const left = new Map(entries.map((one) => [one.id, one]));
  const more = new Map();
  for (const one of entries) more.set(one.points, (more.get(one.points) ?? 0) + 1);
  let seen = 0;
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const from = left.get(row.id);
    if (from === undefined || from === row || row.points !== from.points || !Object.is(row.since, from.since)) {
      assert.fail(`row ${index} (${row.id}) is not the row of an entry`);
    }
    left.delete(row.id);
    if (index > 0 && !above(rows[index - 1], row)) assert.fail(`rows ${index - 1} and ${index} are in the wrong order`);
    // The rows with more points are all the rows of the scores met before this one.
    if (index > 0 && rows[index - 1].points !== row.points) seen += more.get(rows[index - 1].points);
    if (row.rank !== seen + 1) assert.fail(`row ${index} (${row.id}) has rank ${row.rank}, not ${seen + 1}`);
  }
  assert.equal(left.size, 0);
}

test('10,000 entries with many ties on scores past 2^64 and on times are ordered and ranked', () => {
  const scores = run(10000, 40, 7);
  const times = run(10000, 3, 11);
  const entries = scores.map((score, index) => {
    return entry(`m${index}`, (1n << 64n) + BigInt(score), times[index] * 2 ** 40 + (index % 2));
  });
  const rows = rank(entries);
  verify(entries, rows);
  assert.equal(new Set(rows.map((row) => row.rank)).size, 40);
  assert.equal(rows[0].rank, 1);
  assert.equal(rows[9999].points, 1n << 64n);
  verify(mixed(entries, 3), rank(mixed(entries, 3)));
  assert.deepEqual(rank(mixed(entries, 5)), rows);
});

test('10,000 entries tied on points and on time: the ids alone decide, and every rank is 1', () => {
  const ids = Array.from({ length: 10000 }, (_, index) => String(index));
  const entries = mixed(ids.map((id) => entry(id, 12n, SAFE)));
  const rows = rank(entries);
  verify(entries, rows);
  // Plain sort orders strings by their code units: '0', '1', '10', '100', '1000', '1001', ...
  assert.deepEqual(rows.map((row) => row.id), ids.toSorted());
  assert.deepEqual(rows.slice(0, 6).map((row) => row.id), ['0', '1', '10', '100', '1000', '1001']);
  assert.equal(rows.every((row) => row.rank === 1), true);
});

test('10,000 different scores, given lowest first, highest first and mixed: the ranks run from 1 to 10,000', () => {
  const base = 10n ** 30n;
  const rising = Array.from({ length: 10000 }, (_, index) => entry(`m${index}`, base + BigInt(index), index));
  for (const entries of [rising, rising.toReversed(), mixed(rising, 21)]) {
    const rows = rank(entries);
    verify(entries, rows);
    for (let index = 0; index < 10000; index += 1) {
      if (rows[index].rank !== index + 1 || rows[index].points !== base + BigInt(9999 - index)) {
        assert.fail(`row ${index} is ${rows[index].id} with rank ${rows[index].rank}`);
      }
    }
  }
});

test('shared ranks skip as many places as were shared: blocks of 1, 10, 100, 1,000 and 8,889 members', () => {
  const blocks = [1, 10, 100, 1000, 8889];
  const entries = [];
  for (const [block, size] of blocks.entries()) {
    for (let index = 0; index < size; index += 1) {
      entries.push(entry(`b${block}-${index}`, BigInt(5 - block) << 70n, (index * 7919) % 1009));
    }
  }
  const rows = rank(mixed(entries, 17));
  verify(entries, rows);
  const ranks = new Map();
  for (const row of rows) ranks.set(row.rank, (ranks.get(row.rank) ?? 0) + 1);
  assert.deepEqual([...ranks], [[1, 1], [2, 10], [12, 100], [112, 1000], [1112, 8889]]);
  assert.equal(rows[10].rank, 2);
  assert.equal(rows[11].rank, 12);
  assert.equal(rows[9999].rank, 1112);
});

test('1,500 mixed entries: the same rows as a board built without any sort', () => {
  const scores = run(1500, 25, 31);
  const times = run(1500, 6, 37);
  const names = run(1500, 2147483647, 41);
  const entries = scores.map((score, index) => {
    const id = `${index % 2 === 0 ? 'M' : 'm'}${names[index].toString(36)}-${index}`;
    return entry(id, (10n ** 20n) * BigInt(score), times[index] * 1000);
  });
  const rows = rank(entries);
  assert.equal(differs(rows, board(entries)), null);
  verify(entries, rows);
});

test('a board of 300 entries is the same board in 200 different orders of its entries', () => {
  const scores = run(300, 9, 51);
  const entries = scores.map((score, index) => entry(`m${(index * 131) % 300}`, BigInt(score), index % 4));
  const expected = board(entries);
  for (let round = 0; round < 200; round += 1) {
    const fault = differs(rank(mixed(entries, 1000 + round)), expected);
    if (fault !== null) assert.fail(`order ${round}: ${fault}`);
  }
});
