import { defineConfig } from 'vitest/config';

/** Relative addresses, so that the built game runs from any folder, as on GitHub Pages. */
export default defineConfig({
  base: './',
  // The tests that run trams along the whole network take a second or two here, and several times that on GitHub.
  test: { testTimeout: 180_000, hookTimeout: 180_000 },
});
