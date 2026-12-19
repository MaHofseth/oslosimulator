# Architecture

The contract is in code: `src/map.ts` (map file formats) and `src/sim/types.ts` (simulation types). Change those only by agreement, as several modules rely on them.

## Flow

`tools/fetch.mjs` -> `data/raw/` -> `tools/build-map.mjs` -> `public/map/network.json` + `public/map/chunks/*.json` -> game.

## Modules

| Path | Job | Exports other modules use |
|---|---|---|
| `tools/`, `public/map/`, `tests/map.test.ts` | Bake OSM and Kartverket data into map files | the files themselves |
| `src/sim/`, `tests/sim.test.ts` | Track graph, points, tram, stops, scoring, autopilot. No DOM, no three.js | `Network`, `RailPath`, `Service`, `autopilot` |
| `src/world/world.ts`, `ground.ts`, `buildings.ts`, `tracks.ts` | Streamed city, plus rails, wires, poles, signs, signals | `World` |
| `src/world/stops.ts` | Every platform, both directions | `Stops` |
| `src/world/depots.ts`, `src/menu.ts`, `src/menumap.ts`, `src/pick.ts`, `index.html`, `src/style.css` | Depot models, start menu | `Depots`, `Menu` |
| `src/world/landmarks.ts` | Hand-made landmark models (Rådhuset, Stortinget, Nationaltheatret) | `Landmarks` |
| `src/world/jernbanetorget.ts` | The square at Jernbanetorget, same interface as `Landmarks` | `Jernbanetorget` |
| `src/world/areas.ts`, `areas/` | More parts of town with hand-made models, one file (and folder) per part | `Areas` |
| `src/world/pointsignals.ts`, `pointnumbers.ts` | Signals at every set of points; real numbers and which points go back by themselves | `PointSignals`, `realPoints` |
| `src/world/linesignals.ts` | Block and crossing signals | `LineSignals` |
| `src/vehicle.ts`, `src/vehicle/` | The SL18, mirror cameras, outside lamps and Christmas lights. `cab.ts` runs the controls; `cab/` holds their layout, printed faces, screens, model and windscreen | `Vehicle` |
| `src/vehicle/plan.ts` | The SL18's floor plan in numbers, and `lay()`, which says how the five sections lie on a track. Drawing, walking and sitting all use it | `SECTIONS`, `DOORS`, `SEATS`, `lay` |
| `src/vehicle/saloon.ts` | The finer interior, added by `Vehicle.furnish()` only to the tram being walked in. `sl18.ts` keeps the plain one that all trams share | |
| `src/vehicle/riders/plan.ts`, `src/vehicle/riders.ts` | Who sits where and how they walk through the car, without graphics; and drawing them, one draw call per tram. The sitting pose is in the vertex shader in `src/world/stops/people.ts` | |
| `src/car/aboard.ts` | The inside of the tram on foot. A place is `x` to the right and `back` behind the nose, as if the tram were always straight; `at()` bends it into the world. `Walker.tram` is set only when our own tram can be entered, and `Aboard.inside` says whether the tram or the city decides where there is room | `Aboard` |
| `src/world/areas/karljohansgate.ts`, `karljohansgate/` | Karl Johans gate. `houses.ts` has one row per house, matched to landmarks `kj-<OSM id>` (STREET in `tools/build-map.mjs`); `paving.ts` cuts the paving along the terrain's own triangles. Only collision walls exist from the start; a generator makes the rest in slices when the camera comes near | |
| `src/world/areas/briskeby.ts`, `lokka.ts`, `frogner.ts`, `bislett.ts`, `ekeberg.ts` and their folders | Parts of town along the lines, made like Karl Johans gate: tables of houses by OpenStreetMap id (`br-`, `gl-`, `fr-`, `bi-`, `ek-`), taken out of the generated town by the lists in `tools/build-map.mjs` (`PARTS` holds buildings OSM has twice), built in short steps when the camera comes near, fine close by and plain beyond. They share `house()` and its textures. `lokka/sitters.ts` has the people at café tables; `ekeberg/line.ts` has `Course` (metres along the line, left and right of it) and `Ground` (how far roads, rails, houses, stops and signals are), which decide where rock and fences may stand | |
| `src/world/areas/vestbanen/` (harbour) | `plan.ts` has the outlines of coast, piers and paving. `harbour()` gives the height of quays, jetties and water to `World.height`, `settle()` lifts the terrain to the quay, and `HOLE` cuts the ordinary ground away. `stone.ts` draws the paving in a shader from small pattern tables; `berths.ts` says who lies where; `basin.ts` builds everything in short slices. The houses on the quays are the `ab-` rows in `tools/build-map.mjs`, drawn by `quayside.ts`. `dev/vestbanen.html` shows the area alone | |
| `src/world/areas/akershus.ts`, `akershus/` | The fortress, built in slices when the camera comes near. `ground.ts` holds its ground as zones with spot heights, without graphics: the terrain, the chunk worker, the van, the walker and the tests all ask it, and `carve` keeps the map's own land below it. `deck` gives the surfaces with a way underneath: the bridge and Store voll. Its houses are the `af-` rows | |
| `src/shade/` | Owns all light and air. Importing it changes pieces of three.js's own shaders (`PATCHES` in `chunks.ts`), so every material with fog gets haze, cloud shadows and reflections. All patches apply or none do, and `tests/shade.test.ts` fails if a new three.js version no longer fits. All numbers sit in one shared array, `air`, filled by `Sky` from the palettes in `air.ts`. `Sky.setTime` runs from 0 (day) to 1 (night), and `dark` and `airNight` carry it to other materials. `rooms()` in `rooms.ts` lights the bluish panes of a landmark's windows at night; the ordinary façades do it in `materials.ts`. `Sky.beam` puts the headlights of the player's tram or van into `air`, and every material adds them itself, so they cost no extra light. Ground that should hold puddles uses `paved()` from `materials.ts` or the define `AIR_PUDDLES`. Mirrors compile without these effects, as they draw without tone mapping | `Sky` |
| `src/world/areas/storgata.ts`, `storgata/` | Four simple landmark buildings, one mesh per material for all of them, built in slices as you come near. Their outlines are landmarks `sg-<OSM id>` from the list `STORGATA` in `tools/build-map.mjs`; if any is missing, none is drawn. Each building is a generator, drawn with the helpers in `kit.ts` | |
| `src/world/areas/oslos.ts`, `oslos/` | Oslo S. `plan.ts` (no graphics) holds tracks, platforms, bridges, fences, ground heights (`level`) and the floor for people on foot, and is also used by the ground worker; `survey.ts` is generated data. The railway is scenery and no part of the tram's network | |
| `src/world/areas/sentrum.ts`, `sentrum/` | The houses along Grensen, Storgata and Prinsens gate (landmarks `se-<OSM id>`, listed as `SENTRUM` in `tools/build-map.mjs`). Uses the house kit in `lokka/houses.ts` through its `Town` hooks; `houses.ts` is the table with one line per house, `fronts.ts` adds window rows, gables, towers and glass fronts, and `street.ts` the hanging lamps and bins. Eleven pieces, detailed within 70 m and flat beyond | |
| `src/world/decks.ts`, `decks/model.ts` | Road bridges as lines with heights and widths. `model.ts` draws them, and cars, van and walker ask `decks.ts` how high the road is | |
| `src/world/land.ts`, `src/world/areas/sinsen.ts`, `sinsen/` | `land.ts` answers for land that is finer than the map's 10 m grid, with cuttings and tunnels, for the main thread and the chunk worker alike. It also serves cameras, masts, the wire and shelter from rain. `sinsen/survey.ts` is generated land heights on a 5 m grid | |
| `src/world/areas/gaustad.ts`, `gaustad/` | The Ring 3 bridge over the stop. `plan.ts` holds the decks and `bank(x, z)`, the ground that lies on top of the map's land (joined through `world/land.ts`); `model.ts` draws the rest | |
| `tools/underbridge.mjs` | Places where the terrain model is wrong under bridges: true rail heights, and optionally a fine grid of ground. New places go here | |
| `src/world/shelter.ts` | Where rain and snow do not fall. `besideStreet` and `nearestStreet` in `src/sim/travel.ts` take the height of streets into account too, so that nobody is sent to the wrong level | |
| `src/world/sidewalks.ts`, `sidewalks/` | The chunk worker lays raised strips along town streets as one mesh per chunk, shown within 280 m and painted on the ground beyond. Terrain heights never include them: use `world.surface()` for what stands on the ground and `world.height()` for the bare land. Places paved by hand are listed in `BARE` (`places.ts`) | |
| `src/vehicle/cab/wiper.ts`, `glass.ts` | The wiper: two parallel arms from the middle below the windscreen with an upright blade. `wiper.ts` has its measurements for the cab, the outside and the tests; the glass remembers in `last` when the blade went by each strip, so drops gather again behind it | |
| `src/sim/fleet.ts`, `src/world/trams.ts` | The other trams. Far away a formula of the timetable, near the player a `Service` each with the autopilot; `room()` keeps them apart by looking at places, not edges. `Trams` lends a few `Vehicle`s to the nearest, and throws the sections of one about when it blows up (`tramwreck.ts`) | `Fleet`, `Trams` |
| `src/world/areas/bigdipper/` | The record shop that can be entered. `place.ts` holds all its measurements, for the models, for walking and for the tests; `tools/build-map.mjs` cuts its floor into the slope. `dev/bigdipper.html` shows the parts alone. `bouquet.ts` has the flowers, bucket and vases. `Clerk.give()` plays her scene from the keys `GRIP` and `LOOK` in `clerk.ts`; `finish()` cuts it short and `settle()` ends it at once | `BigDipper` |
| `src/look.ts` | Who has the mouse. `Look` asks for pointer lock when the game goes on (`wants`), gives it back for anything that needs a cursor, treats a lock lost any other way as a pause, and falls back to mouse mode if refused. No graphics; tested with a stand-in page. In `main.ts`, `reach(x, y)` finds what is at a place in the picture (0, 0 is the middle), `faced()` is what a click uses on foot in first person, and `swing()` turns whichever camera is on | `Look` |
| `src/vehicle/driver.ts`, `driver/` | The driver of another tram. `greet.ts` decides when and how to greet, without graphics, `cast.ts` who is on duty, and `figure.ts` makes the body in steps, at most one per frame. `Trams.update` is told where the player is (`Player`), and `Trams.greet` passes on the player's own gestures. All glass parts of the SL18 have four-component vertex colours, so glass merged with them must have them too. `dev/drivers.html` shows people and gestures | `Driver` |
| `src/hands/` | What the player holds, on foot and at the controls. `waves` has the gestures as keyed poses, who comes next (`Waves`) and the springs that make the fingers follow (`Motion`), without graphics. `Hands.update` is told whether the player sits and whether the picture is from their eyes. `HandsHost.greet` tells the other trams. `kit` (what is refused where, levels, timing), `meet` (what water runs into) and the way of the water in `spray` work without graphics; `wheel` is the menu, `hand` the one hand model in several poses, `props` the things. `useHand(on)` and `waveHand(on)` in `main.ts` are the only ways in for click, keys and buttons. `dev/hands.html` shows them alone | `Hands` |
| `src/world/stops/ekeberg.ts`, `hut.ts` | Which shelter stands on each platform of the Ekeberg line, what is known and what is guessed, and where its walls are; `hut.ts` draws the red houses. Passengers (`around`), the player (`CityGround`, `Footing`) and the masts (`platformPoints`) all read the same plan | |
| `src/world/stops/manners.ts` | Shared by the shaders of all crowds: heads turn to something rude, and people hop when they get wet. `kind` makes people look and wave back, `rude` makes them stare. A new kind of crowd must add its mesh to `crowds` for water to hit it | |
| `src/shop/` | What happens in there: `sale` (records and money, no graphics), `visit` (the player's hands, till and assistant), her `lines`, the `music`. `flowers` says where the bouquet is (bucket, hand, given); `Visit.nearby()` is what can be used without pointing | `Visit` |
| `src/car/` | The fagleder's van, and `walker`, whoever is on foot: `Footing` is the van's ground plus platforms and rooms. `around` keeps walls and trees near the player for both. `loose` is the tram off its rails: five stiff sections on hinges, pulled along by the end that is steered. No move that would put a hinge or an end in a wall is ever made, and `hopping` is its way out when wedged. `engine.ts` is its gearbox for `sound.ts`, which `dev/carsound.html` draws, measures and plays. `physics`, `walls`, `ground`, `company` and `bases` have no graphics; `fagleder` ties them to the city; the rest is looks | `Fagleder` |
| `src/ride/` | Riding bikes and e-scooters. `physics.ts` (handling), `stands.ts` (where bikes stand, worked out in the map worker) and `rider.ts` (getting on and off, crashes, hints) are free of graphics and tested. `model.ts` draws all bikes, scooters, riders and racks as four instanced meshes bent in the shader, `grip.ts` the hands, `view.ts` the cameras, `sound.ts` the sound. While riding, `walker` stays set and `Rider` moves it. Bikes and scooters that stand about belong to `Drivers` in `src/world/traffic/drivers.ts` | `Rider` |
| `src/travel.ts`, `src/sim/travel.ts` | Fast travel: the map asks the game through `TravelHost`; the tram is moved with `Service.relocate()`, which must reset any new per-trip state in `Service` | `Travel` |
| `src/world/traffic.ts`, `traffic/` | Cars, scooters, riders, crashes. Gets the tram as places (`TramView`), never the tram, so it cannot affect it | `Traffic` |
| `src/main.ts`, `src/hud.ts`, `src/audio.ts` | Wiring, HUD, sound | |

## Interfaces

```ts
// sim: the physics stays one-dimensional; RailPath maps the odometer onto the graph
class Network { constructor(data: NetworkData); readonly data: NetworkData; pose(edge: number, s: number, dir?: 1 | -1): Pose }
class RailPath implements RailView { }            // the trail behind the tram and the route ahead
class Service {
  constructor(network: Network, mode: Mode, weather?: Weather, random?: () => number)
  readonly mode; readonly network; readonly path: RailPath; readonly tram: Tram  // path and tram stay the same objects for the whole shift
  time; score; results; finished; speeding; rough; redsPassed; boarding
  readonly route: StopAhead[]        // line mode: all stops; free mode: empty
  readonly current: StopAhead | undefined  // next stop on the path being driven, in both modes
  readonly toStop: number; readonly atStop: boolean; readonly limit: number; readonly delay: number  // delay is 0 in free mode
  readonly nextSignal: { s: number; aspect: Aspect } | undefined
  signalAspect(index: number): Aspect      // index into NetworkData.signals, for drawing
  readonly points: PointsAhead | undefined // next facing points within 400 m
  setPoints(option: number): void; nudgePoints(by: -1 | 1): void   // left / right
  changeEnds(): boolean                    // drive from the other cab; only at a standstill
  pointsState(approach: Link)              // for the signals: which way, and locked or not
  toggleDoors(): void                      // refuses only while moving
  waiting(site: number): number            // passengers at a StopSite
  onNotice; onDoors; onStop; onPoints; onLeftLine      // callbacks
  step(dt: number): void
}

// world: each has a THREE.Group called `group`
class World  { constructor(net: NetworkData, opts: { anisotropy: number; baseUrl: string });
               setWeather(w); update(camera: Vector3, dt: number): void; height(x, z): number | undefined;
               ready(x, z): Promise<void>; setSignals(aspect: (i: number) => Aspect): void; readonly solids: Object3D[] }
class Stops  { constructor(net: NetworkData); setWeather(w); update(camera: Vector3, waiting: (site: number) => number, boarding: { site: number; left: number } | undefined): void }
class Depots { constructor(net: NetworkData); setWeather(w); update(camera: Vector3): void; readonly solids: Object3D[] }

class Landmarks { constructor(net: NetworkData); setWeather(w); update(camera: Vector3): void; readonly solids: Object3D[] }

// menu
class Menu   { constructor(net: NetworkData); onStart: (mode: Mode, weather: Weather, tram: Livery) => void; onWeather: (w: Weather) => void; show(): void; hide(): void }
```

## Conventions

- `Tram`: `emergency` is the red mushroom, held until standstill; `farebrems` can be let go while moving; `holding` is the brake at a standstill; `doors` runs from 0 to 1 in 3 s. A notch asks for an acceleration, the same uphill and downhill.
- The cab's `pick(ray)` gives a `CabControl`; `src/main.ts` runs its `action`, usually a key code. Actions starting with `cab:` stay inside the cab.
- While the menu is open (`home` in `src/main.ts`) nothing is drawn or simulated. `menu.onChoice` only has `World.ready()` fetch the streets at the place chosen, and a newer call to it ends an older one. `reveal()` draws the first picture before the menu goes.
- `Service.route` is this trip only: with `Mode.from` it starts at that stop, so an index into it is not one into `LineData.dirs[].stops`. `startOf()` decides what `from` means, everywhere.
- A line without trips in the timetable (11) has no departure: `Fleet.begin()` finds it a gap, and `Fleet.planned` holds times that allow for the slower trams ahead. `Fleet.runs(line)` tells whether a line has trams.
- `toTrack()` puts a derailed tram down on the rails under it, judged by its nose first; it calls `Service.leaveLine()` if they are not the line's.
- `besideStreet()` finds the van a place to park, `nearestStreet()` the nearest way back on the road.
- Closing the doors is a departure, but `Service` remembers the stop until the tram has left it: opening again carries on boarding.
- On foot, `walker` is set and `driving` keeps telling which vehicle waits, van or tram. The service runs on either way; the report at the terminus waits until the driver is back.
- Off the rails `service.loose` is set, the odometer `tram.s` stands still, and `RailPath.elsewhere` answers `pose()` for it, so whatever draws or avoids the tram needs to know nothing. `Service.drift()` runs instead of `step()`; `relocate()` ends it.
- On foot in mouse mode a drag looks around, so things are taken with a click that did not move.
- Call `warm()` in `src/main.ts` after adding models late, or their shaders are compiled when first seen and the picture stops for a moment.
- `suburban(x, z)` in `src/sim/rules.ts` says where forstadsbane rules apply. Signs, cab and HUD all ask it: yellow square limits there, round road signs everywhere else.
- Points stay as last set (`RailPath.lie`), except those in `Network.returns`, which go back when the rear of the tram has passed. A line's route is followed until the tram runs over points set another way; then `Service` turns to free mode.
- Directions: `yaw = Math.atan2(-dx, -dz)` turns local -z along travel. A point `side` metres right of travel is `(x - dz * side, z + dx * side)`.
- Rail level is `EdgeData.y`. Terrain is flattened to rail level within 16 m of any surface track.
- No environment map, so keep metalness under 0.3. Fog ends at 900 m (clear), 480 (rain), 330 (snow).
- `Service.flow` holds the totals of who got on and off. `Vehicle.ride` follows them each frame and must be called once the camera is in place. `Stops.update` hands people over to `vehicle.riders` and takes them back.
- `Area.update` also takes `dt` and what is passing, the van or a tram off its rails, so that strollers can step aside.
- The start menu covers the whole window: choices on the left, the map in the rest. `src/pick.ts` decides, without a browser, what a pick leads to (line, direction, `Mode.from`, `site`) and what is kept when something else changes. `src/menumap.ts` draws the map and finds the stop nearest to the pointer; the marks take no pointer events. Name sizes are in both `NetworkMap.draw` and `style.css` and must agree.
- Map credits for OpenStreetMap, Kartverket and Entur stay visible in the menu.
