// Roads that go down under others (src/world/areas/skoyen/ and filipstad/): OpenStreetMap has the pieces below as tunnels, which the map leaves out.

/** By way, with the width. They are for traffic only, as the cuttings and tunnels they lie in are drawn by hand. */
const WIDE = { 98067682: 7.2, 98067691: 7.2, /* Skøyen */ 5094552: 10, 5094554: 10 /* Framnestunnelen at Filipstad */ };
export const BELOW = Object.keys(WIDE).map(Number);
export function underpasses(index) { for (const [id, width] of Object.entries(WIDE)) { const w = index.get(`way/${id}`); if (w) w.tags = { ...w.tags, width: `${width}` }; } }
