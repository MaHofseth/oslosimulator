# Oslo tram simulator

Drive an SL18 through Oslo in the browser, on real track geometry, terrain and buildings. Pick a line (12, 13, 15, 17, 18 or 19, either way) or roam the whole network from Holtet or Grefsen depot. Points can be moved everywhere; taking another way than your line turns the trip into free roam. Or drive the fagleder's van around the city.

| Key | Does |
|---|---|
| W, S, X, Space | Power, brake, coast, emergency brake |
| Shift (hold) | Super boost, up to 200 km/h. With the brake (S) as well: super brake |
| J | Leave the tracks and drive the tram like a car; J again puts it back |
| D | Doors |
| ← → | Set the points ahead |
| R | Change ends (free roam, standing still) |
| C, F | Next camera, free camera (W, A, S, D, Q, E, Shift to fly) |
| G | Fast travel: pick a stop or depot on the map |
| B, H, Z | Bell, horn, sand |
| M, P, T, Esc | Mute, pause, autopilot, menu |

In the cab, the buttons can be clicked and the controller dragged; past full brake it is farebrems. Drag anywhere else to look around.

The other trams follow the real timetable, by the time and day it is in Oslo. On a line you take over its nearest departure. At night, when hardly any are out, it is noon instead. They are solid: keep your distance.

If you close the doors too early, open them again before you leave and boarding carries on.

In the van: W, A, S, D or the arrows drive, Space is the handbrake, L the beacon, H the horn, and R puts you back on the nearest street. Stop and press E to get out.

The tram can be left too: stop and press V. Its doors open if they were shut, and it waits with the brakes on while the timetable and the other trams go on. V or E beside it gets you back in the cab.

On foot: W, A, S, D walk, drag to look around, Shift runs. E uses whatever the hint on screen says, and gets you back in the van or the tram when you stand by it. The record shop Big Dipper, in Møllergata by Stortorvet (the green dot on the small map), can be entered. Click a record, or look at it and press E, to take it; R puts the last one back. Hand them over at the till, then pay. The money is not real and there is no limit to it.

Off the tracks, W and S drive and brake or back, A and D steer, Space is the handbrake, O opens the doors and V gets you out. The front goes where it is steered and the sections follow in its tracks. Houses stop it; trees, kerbs and what stands on platforms do not. J puts it back on the nearest track, on a line at the nearest place along it, where stops driven past count as skipped. The fjord does the same.

Run into another tram, on the rails or off, and it blows up without slowing yours. Everybody on board comes down by parachute.

The door marked "kun ansatte" in Big Dipper is not locked.

Q on foot takes out a gun, and puts it away again; click or Space fires. A car takes three shots before it flies off and explodes, a scooter one, and its rider lands by parachute. People and trams cannot be hit, and it stays away inside the shop.

```
npm install
npm run dev      # play
npm test         # simulation and map checks
npm run build    # static site in dist/
```

## How it fits together

- `tools/` downloads map data (`npm run map:fetch`) and bakes it into `public/map/` (`npm run map:build`). The downloads, in `data/raw/`, are not in the repository; the baked map is. Line 15 is put together from 12 and 13 in `tools/build-map.mjs`, as OSM has no relation for it.
- `npm run timetable` fetches the trams' timetable from Entur: an ordinary Tuesday, Saturday and Sunday. Give it three other dates when the timetable changes.
- `PIPER=<folder> npm run voice` records the stop announcements, and what people at Big Dipper say (`src/shop/lines.ts`), into `public/voice/` with three speakers of the [Piper](https://huggingface.co/rhasspy/piper-voices) voice `no_NO-nvcc-medium`. `tools/voice.mjs` says how to set that up (macOS only, for `afconvert`).
- Every push to `main` is tested, built and published to GitHub Pages by `.github/workflows/pages.yml`.
- `src/sim/` is the simulation: track, tram dynamics, stops, signals, scoring and autopilot. It has no graphics code, so tests can drive whole lines.
- `src/world/`, `src/vehicle.ts`, `src/audio.ts` and `src/hud.ts` draw and voice what the simulation says.

In dev mode, `__sim` in the console holds the running game: `__sim.begin({ kind: 'line', line: '17', dir: 0 })`, `__sim.auto()` for the autopilot and `__sim.advance(60)` to skip a minute.

## What is real and what is not

Real: track, stop positions, terrain heights, building outlines, street layout, individual trees, traffic signal locations, the other trams' departures and passing times (Entur), the stops and termini of 2026, points numbers and points signals (Sporveien's D02418 and D02421).
Invented: the cars, the scooters, the look of the fagleder's van, and what happens when you hit them.
Invented: every record, artist and sleeve in the shop, its prices, its music, its assistant, its boss and his lasskjørerdram.

Estimated: heights and details of the hand-made landmarks, where line signals stand, which shelter some stops have and their sizes, speed limits (street limit combined with curve radius), building heights where no floor count is mapped, façades, signal timing, the timetable you are measured against, the van's engine, the inside of Big Dipper and everything above its ground floor (the front follows a photograph), and the tram's performance figures.

## Data

Map data © OpenStreetMap contributors, ODbL. Terrain © Kartverket, CC BY 4.0. Timetable from Entur, NLOD. Voices by Piper, `no_NO-nvcc-medium`, trained on data from the National Library of Norway, CC0. Keep the credits visible if you publish this.
