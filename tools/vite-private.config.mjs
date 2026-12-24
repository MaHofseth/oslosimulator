// The game served with a map of one's own (npm run map:build -- --out <dir>) in place of public/map:
//   MAP_DIR=<dir> npx vite --config tools/vite-private.config.mjs --port 5190
// NO_HMR=1 keeps the page from reloading while others edit the code.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), dir = resolve(process.env.MAP_DIR || join(root, 'public/map'));

export default {
  // Its own cache of dependencies, so the shared dev server's is left alone.
  root, base: './', clearScreen: false, cacheDir: process.env.VITE_CACHE || join(root, 'node_modules/.vite-private'),
  server: process.env.NO_HMR ? { hmr: false } : {},
  plugins: [{
    name: 'private-map',
    configureServer(server) {
      server.middlewares.use('/map', (req, res, next) => {
        const file = join(dir, decodeURIComponent(req.url.split('?')[0]));
        if (!file.startsWith(dir + sep) || !existsSync(file) || !statSync(file).isFile()) return next();
        res.setHeader('Content-Type', file.endsWith('.json') ? 'application/json' : 'application/octet-stream');
        res.setHeader('Cache-Control', 'no-store');
        createReadStream(file).pipe(res);
      });
    },
  }],
};
