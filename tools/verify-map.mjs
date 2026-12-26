// Checks that two builds of the map are the same, byte for byte (network.json and every chunk), e.g. after a change meant to make the
// build faster and nothing else:
//   node tools/verify-map.mjs <a> <b>   compares two maps already built (npm run map:build -- --out <dir>)
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const files = (dir, sub = '') => readdirSync(join(dir, sub)).flatMap((f) => (statSync(join(dir, sub, f)).isDirectory() ? files(dir, join(sub, f)) : [join(sub, f)]));
const ours = (f) => f === 'network.json' || (f.startsWith('chunks') && f.endsWith('.json')); // what build-map writes; the backdrop and timetable are copies
const [a, b] = process.argv.slice(2);
if (!a || !b) { console.log('usage: node tools/verify-map.mjs <map a> <map b>'); process.exit(2); }
const fa = files(a).filter(ours), fb = files(b).filter(ours), bad = [];
for (const [dir, list] of [[a, fa], [b, fb]]) if (!list.includes('network.json') || list.length < 2) { console.log(`${dir} is no map: it has ${list.includes('network.json') ? 'no chunks' : 'no network.json'}`); process.exit(2); }
for (const f of new Set([...fa, ...fb])) {
  if (!existsSync(join(a, f)) || !existsSync(join(b, f))) bad.push(`${f}: only in ${existsSync(join(a, f)) ? a : b}`);
  else if (!readFileSync(join(a, f)).equals(readFileSync(join(b, f)))) bad.push(`${f}: differs`);
}
console.log(bad.length ? `NOT the same:\n${bad.join('\n')}` : `the same: ${fa.length} files, byte for byte`);
process.exit(bad.length ? 1 : 0);
