// Makes src/world/areas/oslos/survey.ts, the railway at Oslo S: node tools/oslos/all.mjs [first step], from the top folder of the project.
// Needs public/map (npm run map) and, for step 1, the tiles of npm run map:fetch. Step 2 asks Kartverket for heights, if they are not there yet.
// What the steps hand on to each other lies in data/raw/oslos. The last change to plan.ts is made there by hand, not here.
const STEPS = ['1-near', '2-heights', '3-graph', '4-tracks', '5-platforms', '6-survey', '7-fences'], first = Number(process.argv[2] ?? 1);
for (const s of STEPS.slice(first - 1)) { console.log('----', s); await import(`./${s}.mjs`); }
