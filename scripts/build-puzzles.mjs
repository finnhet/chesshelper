// Usage: node scripts/build-puzzles.mjs lichess_db_puzzle.csv [perBucket=4200]
// Source: https://database.lichess.org/#puzzles (CC0). Run once; output is committed to public/puzzles/.
import { createReadStream, mkdirSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const [file, per = '4200'] = process.argv.slice(2);
const N = +per, B = 200, MIN = 400, MAX = 2800;
const buckets = new Map(); // bucket -> { seen, items }
let first = true;
for await (const line of createInterface({ input: createReadStream(file) })) {
  if (first) { first = false; continue; }
  const [id, fen, moves, rating, rd, pop, plays, themes] = line.split(',');
  if (+pop < 90 || +rd > 90 || +plays < 500) continue;
  const b = Math.floor(Math.min(Math.max(+rating, MIN), MAX - 1) / B) * B;
  const g = buckets.get(b) ?? { seen: 0, items: [] };
  buckets.set(b, g);
  const row = [id, fen, moves, +rating, themes];
  if (g.items.length < N) g.items.push(row); // reservoir sampling
  else { const j = Math.floor(Math.random() * ++g.seen); if (j < N) g.items[j] = row; continue; }
  g.seen++;
}
mkdirSync('public/puzzles', { recursive: true });
let total = 0;
for (const [b, g] of buckets) {
  writeFileSync(`public/puzzles/${b}.json`, JSON.stringify(g.items));
  total += g.items.length;
  console.log(b, g.items.length);
}
console.log('total', total);
