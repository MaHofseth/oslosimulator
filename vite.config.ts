import { defineConfig } from 'vitest/config';

/** Relative addresses, so that the built game runs from any folder, as on GitHub Pages. */
export default defineConfig({
  base: './',
  // Lets `new Profiler(…)` in the console show where a frame's time goes (only in the development server).
  server: { headers: { 'Document-Policy': 'js-profiling' } },
  // The tests that run trams along the whole network take a second or two here, and several times that on GitHub.
  // BUILDCACHE: MAP_DIR=<dir> has the tests read a map built there (tests/mapdir.ts).
  // At most 2 test files at a time (VITEST_MAX_WORKERS=n for more), as other work shares the machine's 10 cores, but all 4 of GitHub's.
  test: { testTimeout: 600_000, hookTimeout: 600_000, setupFiles: ['tests/mapdir.ts'], maxWorkers: Number(process.env.VITEST_MAX_WORKERS) || (process.env.CI ? 4 : 2) },
});
