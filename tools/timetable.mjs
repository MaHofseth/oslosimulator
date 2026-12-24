// Fetches the trams' timetable from Entur's open journey planner (NLOD) and bakes it into public/map/timetable.json (format: src/sim/fleet.ts).
// Usage: node tools/timetable.mjs [a Tuesday, a Saturday and a Sunday, as 2027-01-12]
import { readFile, rename, writeFile } from 'node:fs/promises';
import { timetableBeyond } from './bekkestua.mjs';

const DAYS = process.argv.length > 4 ? process.argv.slice(2, 5) : ['2027-01-12', '2027-01-16', '2027-01-17'];
const net = JSON.parse(await readFile('public/map/network.json', 'utf8'));
const plain = (name) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ T$/, '').toLowerCase();
const minutes = ({ time, dayOffset }) => { const [h, m, s] = time.split(':').map(Number); return h * 60 + m + s / 60 + dayOffset * 1440; };

async function journeys(line, date) {
  const query = `{ serviceJourneys(lines: ["RUT:Line:${line}"], activeDates: ["${date}"]) { passingTimes { departure { time dayOffset } quay { name } } } }`;
  const r = await fetch('https://api.entur.io/journey-planner/v3/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json', 'ET-Client-Name': 'hobby-tramsim' }, body: JSON.stringify({ query }) });
  if (!r.ok) throw new Error(`Entur: HTTP ${r.status}`);
  return (await r.json()).data.serviceJourneys.map((j) => j.passingTimes);
}

const days = [];
for (const date of DAYS) {
  const day = {};
  for (const line of net.lines) {
    const dirs = line.dirs.map((d) => ({ names: d.stops.map((i) => plain(net.stops[i].name)), runs: [], trips: [], known: new Map() }));
    let left = 0;
    for (const calls of await journeys(line.id, date)) {
      // A short trip is part of a whole one.
      const names = calls.map((c) => plain(c.quay.name)), fits = (d) => { for (let i = 0; i + names.length <= d.names.length; i++) if (names.every((n, k) => n === d.names[i + k])) return i; return -1; };
      const dir = names.length < 4 ? undefined : dirs.find((d) => fits(d) >= 0);
      if (!dir) { left++; continue; }
      const start = minutes(calls[0].departure), from = fits(dir), t = calls.map((c) => minutes(c.departure) - start), key = `${from}:${t}`;
      if (!dir.known.has(key)) { dir.known.set(key, dir.runs.length); dir.runs.push({ from, t }); }
      dir.trips.push([start, dir.known.get(key)]);
    }
    for (const d of dirs) d.trips.sort((a, b) => a[0] - b[0]);
    console.log(date, line.id, dirs.map((d) => `${d.trips.length} trips, ${d.runs.length} running times`).join(' | '), left ? `(${left} left out)` : '');
    day[line.id] = dirs.map(({ runs, trips }) => ({ runs, trips }));
  }
  days.push(day);
}
timetableBeyond({ days }, net); // line 13 goes on to Bekkestua here
const text = JSON.stringify({ from: DAYS, days });
await writeFile('public/map/timetable.json.tmp', text);
await rename('public/map/timetable.json.tmp', 'public/map/timetable.json');
console.log(`${(text.length / 1024).toFixed(0)} kB`);
