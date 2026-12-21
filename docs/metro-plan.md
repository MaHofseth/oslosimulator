# The Oslo Metro in the game: plan

What the user asked for (December 2026): the Oslo Metro (T-banen) with its tracks, trains and stations. It should be driveable, and the MX3000 should be driveable on both tram and metro tracks. A connecting track and tunnel should run from Øraker to Kolsåsbanen towards Jar, with a signal at Øraker that lets the driver choose between Jar and the end at Øraker.

## What is there already

- `src/world/metro/`: scenery-only metro.
  - `track.ts` has track with a third rail, ballast and platforms, built as a `Deck`.
  - `train.ts` has an MX3000 model of three 17.6 m cars.
  - `furniture.ts` has station furniture.
  - These are used as backdrop at Majorstuen, Forskningsparken, Storo, Sinsen and Trondheimsveien. Nothing drives on them, and none of it is in the tram network.
- The tram network is `public/map/network.json`, built by `tools/build-map.mjs` from OpenStreetMap relations of the tram lines. It holds edges, stops, lines, signals and depots. The simulator (`src/sim/`) and the drivable vehicles (`src/vehicle/kinds.ts`: SL18, SL95, SL79) run only on it.
- Points are chosen with the arrow keys (`service.nudgePoints`). Point signals show the way that is set (`src/world/pointsignals.ts`).

## Steps

The order is chosen so that each step works and can be published on its own.

1. **Øraker to Jar.**
   - Add the connecting track from the Øraker terminus through the short tunnel to Kolsåsbanen, and up to Jar station, to the network as tram-network edges.
   - Points and a point signal at Øraker choose between Jar and the end at Øraker. Free roam can drive through; line 13 keeps ending at Øraker.
   - Jar gets a platform, so a tram can turn there (change ends).
2. **MX3000 driveable on tram track.**
   - A new vehicle kind on the menu, using the existing model.
   - It needs:
     - two 3-car units: one unit to start with, a choice of 6 cars later;
     - a driver's cab and desk;
     - its own drive figures: 750 V DC, 70 km/h top speed, about 1.0–1.3 m/s² acceleration, regenerative braking;
     - a voice: a VVVF inverter whine;
     - doors on both sides.
   - On tram tracks it runs under the overhead wire. The real MX3000 has no pantograph, so this is a game liberty. That is noted in the menu text.
3. **Metro network data.**
   - Extend `tools/build-map.mjs`, or a sibling `tools/metro.mjs`, to read the T-bane route relations (lines 1–5) from OpenStreetMap.
   - It builds metro edges, which are flagged `metro` so traffic, wires and street rules leave them alone, plus stations and signals.
   - Start with the parts inside Ring 2 and the shared tunnel (Majorstuen to Tøyen/Ensjø), then the branches out.
   - Heights come from the tunnel and bridge tags, as for the tram.
4. **Metro world.**
   - Draw the metro edges with `metro/track.ts`: ballast, third rail, no overhead wire.
   - Add tunnel mouths, and stations: underground halls for the shared tunnel, simple platforms with shelters above ground.
   - Hide or replace the scenery-only metro pieces where the real ones now run.
5. **Metro service.**
   - Metro trains running to the timetable on the metro edges, using `tools/timetable.mjs` and Entur, as the trams do.
   - A menu choice to drive a metro line, metro stops in the travel map and the start map, and metro signals (ATC blocks: simplified to signals that turn red behind a train).
6. **Polish.** Announcements for metro stations, the cab screens, the 6-car units, depots at Ryen and Avløs.

## Rules that carry over

- Use only facts from the handbooks: no text, pictures, numbers or file names in the project.
- Map data credits (OpenStreetMap, Kartverket, Entur) stay visible.
- Keep it cheap to draw: the game was just optimised because it ran the user's Mac hot.

## Status

- Step 1: done December 2026, for free roam. One OSM tile (7490_663) and 80 grid heights from Kartverket were fetched for it. From the end of line 13 at Øraker both tracks go on through the Øraker tunnel onto Kolsåsbanen and up to Jar, about 1.5 km of new track (the ways are listed as `JAR` in `tools/railway.mjs`, marked `metro` in network.json). The points at Øraker get a point signal like any other and are set with the arrow keys: Øraker (line 13) or Jar; they lie for Øraker, and trams on the timetable never take the link. Jar has a stop on each track, with its platform and shelter, where the track ends about 70 m on, so a tram can change ends there. Line 13 and its timetable are as before. Left for later: the wire hangs all the way to Jar, where Kolsåsbanen has a third rail; the speed is 30 km/h throughout, as OSM gives none; rail heights there come from the 50 m grid only, so the tunnels stand partly above the ground as concrete boxes until Kartverket's heights along the new track are fetched (a later `node tools/fetch.mjs elevation` asks for them, about 150 points, and `osm` for two more tiles south of it); Jar has no recorded announcement until `npm run voice` is run with Piper.
- Step 2: done for the tram network, December 2026. The MX3000 (`src/vehicle/mx3000/`) is a choice on the start menu as one 3-car unit in Ruter's grey and white: cab at each end (R drives from the other), three plug doors a side on every car, gangways, shoes for the third rail, no pantograph. Drive figures in `src/sim/drives.ts` (70 km/h, 1.25 m/s², 98 t), an IGBT whine in `src/vehicle/voice.ts`, and a two-tone horn on B. Game liberties: steps down in every doorway for the trams' low platforms, and it takes tram curves of 18 m, where its ends swing out about a metre more than an SL18's. Not yet: the second unit, its own cab screens, a metro timetable.
- Steps 3–6: not started.
