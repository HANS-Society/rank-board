function compareRows(a, b) {
  if (a.points !== b.points) return a.points > b.points ? -1 : 1;
  if (a.since !== b.since) return a.since - b.since;
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}

/** Rank members by points, breaking ties by time and then ID while preserving the shared rank. */
export function rank(entries) {
  if (!Array.isArray(entries)) throw new TypeError('entries must be an array');
  const count = entries.length;
  if (count > 10_000) throw new RangeError('at most 10000 entries are allowed');

  // Snapshot the three fields. Every row must pass its type checks before any value is range-checked.
  const rows = [];
  for (let i = 0; i < count; i++) {
    const entry = entries[i];
    if (entry === null || typeof entry !== 'object') throw new TypeError('entry must be an object');
    const id = entry.id;
    if (typeof id !== 'string') throw new TypeError('id must be a string');
    const points = entry.points;
    if (typeof points !== 'bigint') throw new TypeError('points must be a bigint');
    const since = entry.since;
    if (!Number.isInteger(since)) throw new TypeError('since must be an integer');
    rows.push({ id, points, since, rank: 0 });
  }

  for (const { id, points, since } of rows) {
    if (id.length === 0 || id.length > 64) throw new RangeError('id length must be between 1 and 64');
    if (points < 0n) throw new RangeError('points must be nonnegative');
    if (since < 0 || since > Number.MAX_SAFE_INTEGER) throw new RangeError('since is outside the safe range');
  }
  const ids = new Set();
  for (const { id } of rows) {
    if (ids.has(id)) throw new RangeError('ids must be unique');
    ids.add(id);
  }

  rows.sort(compareRows);
  let rank = 0;
  for (let i = 0; i < rows.length; i++) {
    if (i === 0 || rows[i].points !== rows[i - 1].points) rank = i + 1;
    rows[i].rank = rank;
  }
  return rows;
}
