// Kartverket's heights along the metro's tracks, as the tests need them. data/raw is not in git, but the tests hold the rails against the real
// ground, also where the repository is freshly checked out. So the heights along the tracks (not those of the land beside) are kept in
// tests/ground, and read from there when data/raw is not there. Write them anew after fetching: node tools/kept.mjs
// Heights: Kartverket, hoydedata.no (CC BY 4.0).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const NAMES = ['eastmetro-dtm1.json', 'lines14-dtm1.json', 'kolsas-dtm1.json', 'jar-dtm1.json'], KEPT = 'tests/ground';

/** What was fetched into data/raw/<name>, or what is kept of it for the tests, or undefined. */
export function ground(name) {
  const file = [`data/raw/${name}`, `${KEPT}/${name}`].find((f) => existsSync(f));
  return file && JSON.parse(readFileSync(file, 'utf8'));
}

/** What is kept of the text of a file in data/raw, as text: tests/kept.test.ts holds the two against each other. */
export function keep(text) {
  const { source, tracks, tunnels, ways } = JSON.parse(text);
  return JSON.stringify({ source, ...(tracks && { tracks }), ...(tunnels && { tunnels }), ...(ways && { ways: ways.map((w) => ({ ...w, pts: w.pts.map((p) => p.slice(0, 4)) })) }), land: [] });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  mkdirSync(KEPT, { recursive: true });
  for (const name of NAMES) {
    const text = keep(readFileSync(`data/raw/${name}`, 'utf8'));
    writeFileSync(`${KEPT}/${name}`, text); console.log(`${KEPT}/${name}: ${(text.length / 1e6).toFixed(2)} MB`);
  }
}
