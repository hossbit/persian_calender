// Fails when the upstream source has been unreachable (or unparsable) for too long.
// Cached data keeps feeds valid, but silent fallback hides a broken collector.
import {readFileSync} from 'node:fs';
const maxAgeDays = Number(process.argv[2] ?? 2);
const status = JSON.parse(readFileSync('feeds/occasions-status.json', 'utf8'));
const now = Date.now();
const stale = status.sources.filter(source => {
  const age = source.lastSuccess ? (now - Date.parse(source.lastSuccess)) / 86400000 : Infinity;
  return age > maxAgeDays;
});
if (status.unavailable?.length) console.warn(`Years without valid data: ${status.unavailable.map(u => u.year).join(', ')}`);
if (stale.length) {
  console.error(`Source data older than ${maxAgeDays} days for ${stale.length} year(s): ${stale.map(s => s.year).join(', ')}`);
  console.error(`Last error: ${stale.find(s => s.error)?.error ?? 'unknown'}`);
  process.exit(1);
}
console.log('Source data is fresh.');
