/** Select a window of ranked rows around the first matching member, or at the top for a missing member. */
export function around(ranked, id, size) {
  if (!Array.isArray(ranked)) throw new TypeError('ranked must be an array');
  if (typeof id !== 'string') throw new TypeError('id must be a string');
  if (!Number.isInteger(size)) throw new TypeError('size must be an integer');
  if (size < 1 || size > 100) throw new RangeError('size must be between 1 and 100');

  const length = ranked.length;
  let start = 0;
  for (let i = 0; i < length; i++) {
    if (ranked[i].id === id) {
      const centered = i - Math.floor(size / 2);
      start = Math.max(0, Math.min(centered, length - size));
      break;
    }
  }

  const end = Math.min(start + size, length);
  const rows = [];
  for (let i = start; i < end; i++) rows.push(ranked[i]);
  return { start, rows };
}
