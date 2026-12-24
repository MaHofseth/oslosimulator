// With MAP_DIR set, the tests read the map from there instead of public/map: a helper can build and test a map of their own
// (npm run map:build -- --out <dir>) while others use public/map. Unset, this does nothing.
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = process.env.MAP_DIR;
if (dir) {
  const own = resolve(fileURLToPath(new URL('../public/map', import.meta.url))), to = resolve(dir);
  const moved = (p: unknown): unknown => {
    const s = typeof p === 'string' ? p : p instanceof URL && p.protocol === 'file:' ? fileURLToPath(p) : undefined;
    if (s === undefined) return p;
    const abs = resolve(s);
    return abs === own || abs.startsWith(own + sep) ? to + abs.slice(own.length) : p;
  };
  type Fn = (...a: unknown[]) => unknown;
  const wrap = (o: Record<string, unknown>, names: string[]) => {
    for (const n of names) { const f = o[n] as Fn; if (typeof f === 'function') o[n] = (p: unknown, ...rest: unknown[]) => f.call(o, moved(p), ...rest); }
  };
  wrap(fs as unknown as Record<string, unknown>, ['readFileSync', 'existsSync', 'readdirSync', 'statSync', 'lstatSync', 'openSync', 'createReadStream', 'readFile', 'stat', 'readdir', 'access', 'accessSync']);
  wrap(fs.promises as unknown as Record<string, unknown>, ['readFile', 'stat', 'readdir', 'access', 'open']);
  syncBuiltinESMExports();
}
