// Makes src/world/areas/sinsen/survey.ts, the land at Sinsenkrysset with its cuttings filled in: node tools/sinsen/all.mjs [first step], from the top folder.
// Needs public/map (npm run map), and for step 1 the tiles of npm run map:fetch. Step 2 asks Kartverket for heights, if they are not there yet.
// What the steps hand on to each other lies in data/raw/sinsen. Step 3 reads plan.ts and cuts.ts of the game:
// the land has to go under those bridges and over those tunnels, so run it again when they change.
const STEPS = ['1-near', '2-heights', '3-land'], first = Number(process.argv[2] ?? 1);
for (const s of STEPS.slice(first - 1)) { console.log('----', s); await import(`./${s}.mjs`); }
process.exit(); // the server that step 3 reads the game with does not stop by itself
