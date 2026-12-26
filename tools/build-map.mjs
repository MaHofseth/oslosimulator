// Bakes data/raw into public/map/network.json and public/map/chunks/*.json (formats: src/map.ts).
import { mouths } from './mouths.mjs';
import { mkdir, readFile, readdir, rename, unlink, writeFile } from 'node:fs/promises';
import { area, geometry, inside, loadOsm } from './osm.mjs';
import { ahead, buildChains, buildGraph, smoothHeights, smoothPlan } from './track.mjs';
import { DEPOT_WAYS, JAR, SIDINGS, TRAMLINE, addLimits, buildDepots, buildSignals, buildStops, depotSites } from './railway.mjs';
import { CUTTING, beneath, beside, bridgesOver, cutting, grades, joinUp, metroDirections, metroStops, metroWays, ownRanges, platformLines, roadland, scenery } from './metro.mjs';
import { copyFileSync, existsSync, readFileSync, statSync } from 'node:fs'; // BUILDCACHE: copyFileSync, existsSync, statSync
import { missing } from './files.mjs';
import { AREAS, PLACES, rows } from './places.mjs';
import { underBridges } from './underbridge.mjs';
import { roadHeights } from './roadheights.mjs';
import { buildWorld, heightGrid, heightOf } from './world.mjs';
import { WIDTH, roadways } from './widths.mjs';
import { buildMarks } from './marks.mjs';
import { LOW, STORO, hump, storo } from './storo.mjs';
import { viaduct } from './saeter.mjs';
import { BELOW, underpasses } from './underpasses.mjs';
import { NORTH, gardens, north, upland } from './north.mjs';
import { EKLINE, ekebergline, ekgardens, ekland } from './ekebergline.mjs';
import { eufemia, towers } from './eufemia.mjs';
import { intown, intowngardens } from './intown.mjs';
import { GRONLAND, MODELLED, lawns } from './gronland.mjs';
import { bridgeland } from './bridges.mjs'; // CITY
import { lialand } from './liabakken.mjs';
import { bogland, painted as paintedBy } from './bogstad.mjs';
import { KEPT, cityChunks, fill, moreHeights, newChunks, withTiles } from './city.mjs'; // CITY
import { streetside } from './streetside.mjs';
import { tvgardens, tvparts, tveien } from './tveien.mjs';
import { greenery } from './greenery.mjs';
import { WEST, west, westgardens, westland } from './west.mjs';
import { dive, jarRails, jarland } from './jar.mjs';
import { banks, bekkestuaRails, onToBekkestua, timetableBeyond } from './bekkestua.mjs';
import { roabanen, volvatMouths, volvatRails } from './roabanen.mjs';
import { asOpen, eastLevels, eastRails, eastWays, eastland, lidded, underLid } from './eastmetro.mjs'; // EAST
import { kolsasRails, kolsasland } from './kolsas.mjs'; // WEST
import { tubes } from './tubes.mjs';
import { land14, lines14Ways, rails14, stops14 } from './lines14.mjs'; // L14

const t0 = Date.now();
const log = (...a) => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(5)} s `, ...a);
const save = async (file, data) => { // readers never see half a file
  const text = JSON.stringify(data);
  await writeFile(`${file}.tmp`, text);
  await rename(`${file}.tmp`, file);
  return text.length;
};
// BUILDCACHE: --out <dir> (or MAP_OUT) writes the map there instead of public/map, to build and test it privately (MAP_DIR=<dir> for the tests).
// --partial builds with what there is of data/raw, for the first map that some of the rest is measured on.
let out = process.env.MAP_OUT, partial = false;
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === '--partial') partial = true;
  else if (process.argv[i] === '--out' && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) out = process.argv[++i];
  else { console.error(`${process.argv[i]}: usage: node tools/build-map.mjs [--out <folder>] [--partial]    (npm run map:build -- --out <folder>)`); process.exit(2); }
}
const OUT = out || 'public/map', lacking = missing();
if (lacking.length) {
  console.error(`Not on disk, and the map is worse without:\n  ${lacking.join('\n  ')}`);
  if (!partial) { console.error('Nothing is built. --partial builds without them.'); process.exit(1); }
}

// Round Røabanen from the portal at Volvat to Hovseter the land and the rails are Kartverket's (tools/roabanen.mjs).
const roa = roabanen(), roaland = roa ? roa.land : (h) => h;
const osm = await loadOsm(), geo = geometry(osm.index), H = JSON.parse(await readFile('data/raw/heights.json', 'utf8')), land = heightGrid(H), measured = underBridges(land), heights = roadland(roaland(kolsasland(jarland(land14(eastland(ekland(westland(upland(measured)))), lines14Ways(osm.index, geo)))))); // kolsasland (WEST): Kolsåsbanen and Røabanen past Røa on Kartverket's ground (tools/kolsas.mjs); roadland: by the roads over the metro (tools/metro.mjs)
log(`${osm.tiles.length} tiles, ${osm.index.size} elements`);

// The Briskeby line, line 11's own, is being rebuilt until 2027. Its missing middle is laid already here, or the track would end in the street.
for (const w of osm.index.values()) if (w.tags?.railway === 'construction' && w.tags.construction === 'tram' && w.tags.name === 'Briskebylinjen') w.tags = { ...w.tags, railway: 'tram' };

// The trams' own track beyond Øraker, to Jar and Bekkestua (JAR in railway.mjs): laid as tram track, marked as metro track.
for (const id of JAR.ways) { const w = osm.index.get(`way/${id}`); if (w) w.tags = { ...w.tags, railway: 'tram', 'x:metro': 'yes' }; else console.warn(`way ${id} towards Jar is missing from the tiles`); }
for (const id of Object.keys(JAR.stops)) { const n = osm.index.get(`node/${id}`); if (n) n.tags = { ...n.tags, tram: 'yes' }; }

storo(osm.index); underpasses(osm.index);
const low = new Set([...LOW, ...BELOW]);

// Møllergata has had a stray point in the middle of the house at number 3 since it was mapped anew for the road works there.
const stray = osm.index.get('way/539864795'); if (stray) stray.nodes = stray.nodes.filter((n) => n !== 13770178869);

// Where the OSM route relations (March 2026) no longer match the service. A fresh fetch keeps these.
const CORRECTIONS = [
  // Lines 17 and 18 end at Gaustadalléen (December 2026); the relations say Rikshospitalet but stop at Universitetet Blindern.
  { routes: [3259479, 1071153], to: 'Gaustadalléen', ways: [988746157, 988746155], stops: [1334088009, 739929954] },
  { routes: [2921904, 2921903], from: 'Gaustadalléen', ways: [988746154, 988746156], stops: [1334087987, 450943347] },
  // Line 13 goes on by Øraker and Jar to Bekkestua, as it did until 2024 (December 2026); the relations turn in the loop at
  // Lilleaker, which is now tagged disused. Its ways beyond Øraker are found once the metro's track is joined (tools/bekkestua.mjs).
  { routes: [TRAMLINE.out], to: 'Bekkestua', ways: [988450215, 237581816, 1577653346], stops: [1256054289, ...TRAMLINE.stops.out] },
  { routes: [TRAMLINE.home], from: 'Bekkestua', drop: [988450216, 136441883], ways: [67829520, 988450214], stops: [...TRAMLINE.stops.home, 262560129] },
  // Jomfrubråten is served towards the city only (December 2026); the relations leave it out.
  { routes: [3449391, 1071169], stops: [1242392676], after: 'Sportsplassen' },
];
osm.routes = osm.routes.map((route) => CORRECTIONS.filter((c) => c.routes.includes(route.id)).reduce((r, fix) => {
  const { from = r.tags.from, to = r.tags.to, ways = [], drop = [], after } = fix;
  const members = r.members.filter((m) => !(m.type === 'way' && m.role === '' && drop.includes(m.ref)));
  const extra = [...ways.map((ref) => ({ type: 'way', ref, role: '' })), ...fix.stops.flatMap((s) => (Array.isArray(s) ? [{ type: 'node', ref: s[0], role: 'stop' }, { type: 'way', ref: s[1], role: 'platform' }] : [{ type: 'node', ref: s, role: 'stop' }]))];
  let at = fix.to ? members.length : 0; // a new terminus goes on the end it belongs to
  if (after) {
    at = members.findIndex((m) => m.role.startsWith('stop') && osm.index.get(`node/${m.ref}`)?.tags?.name === after) + 1;
    if (!at) throw new Error(`Route ${r.id} has no stop ${after}`);
    if (members[at]?.role.startsWith('platform')) at++;
  }
  return { ...r, tags: { ...r.tags, from, to, name: `${r.tags.ref} ${from} → ${to}` }, members: [...members.slice(0, at), ...extra, ...members.slice(at)] };
}, route));
// Line 11 is there to be driven, though it does not run now and so has no timetable.
// Line 15 runs in place of 11 while the Briskeby line is rebuilt (Ruter's timetable from 5 January 2026; SL18s may not use
// the Briskeby line). OSM has no relation for it: it is line 12 with the stretch between two stops taken from 13.
const splice = (base, via, id, [a, b]) => {
  const part = (route) => {
    const ways = route.members.filter((m) => m.type === 'way' && m.role === ''), rest = route.members.filter((m) => !ways.includes(m));
    const way = (stop) => ways.findIndex((w) => osm.index.get(`way/${w.ref}`)?.nodes.includes(stop)), at = (stop) => rest.findIndex((m) => m.ref === stop && m.role.startsWith('stop'));
    if ([way(a), way(b), at(a), at(b)].includes(-1)) throw new Error(`Route ${route.id} does not call at ${a} and ${b}`);
    return { ways, rest, way, at };
  };
  const p = part(base), q = part(via);
  return { ...base, id, tags: { ...base.tags, ref: '15', name: `15 ${base.tags.from} → ${base.tags.to}` }, members: [
    ...p.rest.slice(0, p.at(a)), ...q.rest.slice(q.at(a), q.at(b)), ...p.rest.slice(p.at(b)),
    ...p.ways.slice(0, p.way(a)), ...q.ways.slice(q.way(a), q.way(b)), ...p.ways.slice(p.way(b)),
  ] };
};
{
  const route = (id) => osm.routes.find((r) => r.id === id);
  osm.routes = [...osm.routes, splice(route(3221098), route(3201249), 15.1, [338425780, 1100442073]), splice(route(3221099), route(3449391), 15.2, [4703406041, 1180687348])];
}
// Modelled by hand in src/world. `h` is a rough overall height; the models use their own sources.
const LANDMARKS = [{ id: 'radhuset', way: 24900009, h: 66 }, { id: 'stortinget', way: 29132806, h: 22 }, { id: 'nationaltheatret', way: 4368869, h: 15 },
  // Around Jernbanetorget (src/world/jernbanetorget.ts).
  { id: 'trafikanten', way: 266134986, h: 30 }, { id: 'ostbanehallen', way: 131419741, h: 18 }, { id: 'ostbanestasjon', way: 352083938, h: 18 }, { id: 'byporten', way: 266134984, h: 25 }, { id: 'oslo-s', way: 4390875, h: 15 },
  // src/world/areas/karljohan.ts
  { id: 'slottet', relation: 12267199, h: 24 }, { id: 'domus-media', way: 5004366, h: 18 }, { id: 'domus-academica', relation: 13943077, h: 16 }, { id: 'domus-bibliotheca', way: 5004360, h: 16 }, { id: 'nasjonalgalleriet', way: 31106819, h: 20 }, { id: 'historisk-museum', way: 31106820, h: 24 },
  // src/world/areas/vestbanen.ts
  { id: 'nasjonalmuseet', relation: 13920125, h: 20 }, { id: 'nobels-fredssenter', way: 24900008, h: 16 }, { id: 'aker-brygge', way: 92647224, h: 24 }, { id: 'nasjonalbiblioteket', way: 25409857, h: 22 }, { id: 'majorstuhuset', way: 24032662, h: 20 },
  // src/world/areas/vestbanen/quayside.ts: sheds, pavilions and kiosks on the quays
  { id: 'ab-shelter-4', way: 784616906, h: 3.2 }, { id: 'ab-shelter-3', way: 519586657, h: 3.2 }, { id: 'ab-shelter-3b', way: 519586658, h: 3.2 }, { id: 'ab-shelter-2', way: 592419644, h: 3.2 }, { id: 'ab-hut-1', way: 592419645, h: 2.7 }, { id: 'ab-hut-2', way: 755849310, h: 2.7 }, { id: 'ab-terminal', way: 1039892683, h: 4 }, { id: 'ab-charger', way: 1181827534, h: 8.5 }, { id: 'ab-fish', way: 545698014, h: 4.4 }, { id: 'ab-kiosk-1', way: 1039892711, h: 2.9 }, { id: 'ab-kiosk-2', way: 1039892742, h: 2.9 }, { id: 'ab-kiosk-3', way: 592419647, h: 3 }, { id: 'ab-kiosk-4', way: 669303835, h: 3 }, { id: 'ab-kiosk-5', way: 337046076, h: 3 }, { id: 'ab-kiosk-6', way: 1039892227, h: 3 }, { id: 'ab-kiosk-7', way: 394470128, h: 3 }, { id: 'ab-kiosk-8', way: 1181870091, h: 3 }, { id: 'ab-clock', way: 592419646, h: 13.5 }, { id: 'ab-lighthouse', way: 592419648, h: 8 }, { id: 'ab-barge', way: 1039892226, h: 3.6 }, { id: 'ab-alta', way: 772265973, h: 5 }, { id: 'ab-shed-28', way: 904746556, h: 5.6 }, { id: 'ab-shed-29', way: 904746555, h: 5.6 }, { id: 'ab-shed-30', way: 111833887, h: 6 }, { id: 'ab-shed-31', way: 905726071, h: 5.5 }, { id: 'ab-shed-31b', way: 905726070, h: 4.5 }, { id: 'ab-shed-31c', way: 1442700469, h: 4 }, { id: 'ab-shed-32', way: 905726072, h: 5.5 }, { id: 'ab-shed-32b', way: 905726069, h: 4.5 }, { id: 'ab-shed-34', way: 111833895, h: 5 }, { id: 'ab-shed-34b', way: 592419642, h: 3.4 }, { id: 'ab-cruise', way: 111833921, h: 6.5 }, { id: 'ab-pub-1', way: 545698010, h: 4 }, { id: 'ab-pub-2', way: 545698011, h: 4 }, { id: 'ab-pub-3', way: 111833920, h: 4 }, { id: 'ab-pub-4', way: 545698012, h: 2.9 }, { id: 'ab-pub-5', way: 545698013, h: 2.9 }, { id: 'ab-pub-6', way: 545698009, h: 4 }, { id: 'ab-info-1', way: 1538940350, h: 2.6 }, { id: 'ab-info-2', way: 1105519898, h: 2.6 },
  // src/world/areas/bjorvika.ts
  { id: 'operahuset', way: 810259696, h: 32 }, { id: 'munch', way: 545260792, h: 58 }, { id: 'deichman', way: 621094378, h: 28 }, { id: 'oslo-atrium', way: 108228376, h: 31 }, { id: 'barcode-klp', way: 135175595, h: 67 }, { id: 'barcode-deg8', way: 131315901, h: 46 }, { id: 'barcode-deloitte', way: 273891730, h: 64 }, { id: 'barcode-deg16', way: 135175594, h: 71 }, { id: 'barcode-mad', way: 273891731, h: 51 }, { id: 'barcode-dnb-a', way: 141942216, h: 64 }, { id: 'barcode-dnb-b', way: 141942217, h: 56 }, { id: 'barcode-dnb-c', way: 135175593, h: 56 }, { id: 'plaza', way: 1509499373, h: 117 },
  // src/world/areas/stortorvet.ts
  { id: 'domkirken', way: 33204291, h: 55 }, { id: 'basarene-1', way: 112087237, h: 10 }, { id: 'basarene-2', way: 112087239, h: 10 }, { id: 'basarene-3', way: 112087252, h: 10 }, { id: 'basarene-4', way: 112087259, h: 8 }, { id: 'glasmagasinet', way: 669529743, h: 24 }, { id: 'borsen', way: 4394538, h: 16 }, { id: 'paulus-kirke', way: 113067814, h: 55 }, { id: 'gamlebyen-kirke', way: 557799193, h: 30 }, { id: 'ekebergrestauranten', way: 115901265, h: 12 }, { id: 'vestre-aker-kirke', way: 114706150, h: 43 },
  // src/world/areas/bigdipper.ts: two houses in one outline, the record shop Big Dipper in the one to the south
  { id: 'mollergata-3', way: 107166460, h: 25 },
];
// The houses and kiosks along Karl Johans gate (src/world/areas/karljohansgate/houses.ts knows them by these numbers), as high as they
// would have been in the world: how built-up a place is goes by that.
const STREET = {
  way: [111845745, 111845772, 111845764, 111845741, 111851434, 111853222, 669513105, 669513094, 112089126, 112089117, 112089120, 112089133, 112089115, 112087250, 112087254, 112087245, 112087247, 619758008, 112089427, 112089421,
    112507914, 669476330, 112509661, 112509646, 112509649, 669476310, 112500582, 112500575, 112500566, 112495453, 112495391, 112495428, 112495411, 111830206, 111830208, 980237644, 1040907151],
  relation: [13931030, 13943073, 9313000, 9312397, 7008092, 9312995, 9313003, 8593888, 9313004, 9312413, 9312402, 7008088],
};
// Drawn inside the outline of another: the higher part of Arkaden, the round hall on Bogstadveien 36, a shed behind 37, and Riddervolds gate 2 as part of a pair.
const PARTS = [1041933866, 129247130, 671348250, 15088321];
// The same for Bogstadveien, Holtegata, Briskeby, Riddervolds gate and Inkognitogata, along line 11 (src/world/areas/briskeby/).
const BRISKEBY = {
  way: [129148706, 129148703, 129148712, 129149048, 129149042, 129149791, 129149794, 129247154, 129247132, 129247145, 129247135, 129247161, 129247157, 129247315, 129247323, 116386886, 116386889, 116386916, 116268946, 116268940,
    116315837, 116315829, 116315851, 116315834, 415270740, 128799194, 128799190, 128799181, 128799179, 128824953, 128824994, 128824949, 128824948, 128824964, 128824947, 128825366, 671348254, 671348252, 671348242,
    128825371, 128825375, 128825370, 128825349, 128825348, 128825593, 128846247, 116315314, 116315305, 116268942, 116268956, 116268949, 108570400, 108522799, 668983369, 108522794, 108570402, 108522801, 108570399, 108522800,
    108570411, 668983368, 116268955, 129367164, 129367182, 129367167, 129367177, 129367176, 129367162, 108570417, 129376652, 129376609, 129376631, 129376620, 129376623, 129376628, 129376625, 132876524, 669210853, 132876526,
    132846076, 132846075, 132846073, 132846080, 124456523, 132846038, 124456524, 124456521, 132841721, 668983397, 132690909, 132690915, 132841729, 132841743, 132691922, 132691934, 132841709, 132841716,
    132766140, 132841720, 668983406, 132841764, 132841725, 132766143, 132766100, 132766107, 132766113, 836037901, 132766375, 132766365, 132766142, 132766120, 132766122, 132766131, 132766367, 132766125, 132766145, 132766377],
  relation: [1742892, 9308450, 13920122],
};
// Solli plass and Frognerveien (src/world/areas/frogner/).
const FROGNER = {
  way: [88580249, 88580316, 88580259, 88580281, 88580288, 88580296, 88639595, 88639609, 88639608, 88639604, 88639590, 134563624, 88639599, 253145762,
    1040016659, 669285220, 669285261, 669285221, 88639594, 132766720, 132766713, 88561782, 132844449, 132844458, 132844468, 132844470, 88561802, 88270540,
    132844452, 132844471, 88270542, 88270533, 88270538, 132873852, 669155388, 669155382, 88267391, 88267399, 88267396, 132966232, 132966849, 132966235,
    133196330, 133196360, 133196384, 132846427, 133328240, 133328225, 133196349, 133196388, 133328226, 133328232, 133198339, 133325175, 133325182, 133325185,
    133325189, 133325167, 133325188, 133319758, 133319744, 88051947, 669155317, 669155314, 669155319],
  relation: [9305699],
};
// Grünerløkka and Torshov, along lines 11, 12 and 18 (src/world/areas/lokka/).
const LOKKA = {
  way: [
    105615401, 105615393, 105721053, 105721044, 105721033, 105721048, 105872945, 105872954, 105873017, 105872952, 105872995, 105872957, 105873000, 105872990, 106090830, 106090828, 106090804, 106090807, 106090816,
    106090822, 106090811, 106090806, 113080246, 1031362260, 113080238, 113080232, 113080263, 113080252, 113080241, 113071918, 113071897, 113071894, 1031362537, 113071875, 113071912, 113500978, 113500990, 113500980, 113500993,
    113500973, 113500970, 113071885, 113071908, 113071880, 113067693, 113067720, 113067794, 113067762, 113067740, 113067681, 70228013, 70228001, 70228015, 70228018, 70228011, 70228005, 70498502, 70498508, 70498509,
    70498512, 70498506, 70498505, 113486608, 113486594, 113486619, 113486635, 113113969, 113113948, 113113966, 113113963, 113485499, 113485501, 113485513, 113485498, 113485496, 113485492, 113113535, 113113538,
    113113556, 113113537, 113113555, 113127056, 113131247, 113131235, 113131218, 113131250, 113131274, 1031362559, 113503303, 113503326, 113503297, 113503306, 113628784, 1031709206, 72756639, 1031709192,
    1031709194, 1031709191, 72756620, 1031709199, 1031709190, 72756607, 1031709310, 1031709209, 72756616, 1031709208, 1031709193, 1031709202, 72756634, 1031709197, 1031709198, 1031709195, 129296266, 113486604,
    108228045, 105872949, 108324384, 124634170],
  relation: [13803838],
};
// Lines 17 and 18 from the court house to Blindern (src/world/areas/bislett/).
const BISLETT = {
  way: [32448520, 5042466, 301901698, 671603525, 116408554, 116316726, 115277339, 115277341, 115277922, 114997221, 114997216, 114997211, 114895773, 115011568, 941809262, 114727813, 5012016, 5012028, 5012029, 69214589, 94984893],
  relation: [13920123, 1603739],
};
// Between Middelalderparken and Holtet, along lines 13 and 19 (src/world/areas/ekeberg.ts).
const EKEBERG = {
  way: [111546665, 111546660, 111548124, 111548130, 111548135, 111548115, 111548126, 111548131, 111548119, 111548138, 111548122, 111548125, 111548118,
    111555053, 111555033, 111555050, 111556682, 115901284, 115901299, 1285854246, 258334865, 720699886, 137620239],
};
// Akershus festning, from Kontraskjæret to Vippetangen (src/world/areas/akershus/).
const AKERSHUS = {
  way: [111833883, 111833891, 111833902, 906178590, 906824676, 906824678, 906899512, 54829933, 54829956, 54830048, 54830211, 54830235, 54830257, 54830274, 54830300, 71960808, 111833873, 111833875, 111833879,
    111833892, 111833898, 111833899, 111833904, 111833908, 111833912, 111833917, 111833918, 111843167, 111843170, 111843171, 111843178, 111843186, 111843187, 111843188, 111843190, 111843192, 111843205, 111843210,
    111843211, 292242386, 559018470, 592419641, 620165309, 669390503, 669390504, 669390505, 669390508, 669390518, 669390521, 904579420, 907149533, 1040907144, 1040907145, 1040907164, 1040907165],
  relation: [13931023, 13931028, 15093128, 15093129, 15093131, 15093132, 15093133, 15093134, 15093135, 15093298],
};
// Gunerius, Oslo City, Folketeaterbygningen and Clarion Hotel The Hub (src/world/areas/storgata.ts).
const STORGATA = { way: [43364377, 1040907172, 1040907182, 1040907123, 1040907157, 10568050, 310669560, 1040313975, 669529754, 112054964, 1040313653, 1040907181] };
// Posthuset, the dark block beside it and Galleri Oslo (src/world/areas/oslos/station.ts).
const OSLOS = { way: [4390874, 137313681, 4757710] };
// Grensen, Storgata and Prinsens gate, along the trams through the centre (src/world/areas/sentrum/).
const SENTRUM = {
  way: [
    112051231, 112051212, 1040647135, 394299230, 112047262, 112089131, 112089111, 1041933873, 112089112, 112089113, 669513101, 669513087, 111851887, 111851880, 111851882, 111851888, 112051234, 112054953, 112054968, 112054995,
    112054990, 112054925, 112054942, 112054940, 112233126, 112233122, 112233113, 112401077, 112401122, 112401102, 112401109, 523288325, 622465200, 112401080, 1031362523, 110198955, 112087231, 112087246, 619758018, 1040907180,
    619758017, 112237586, 112237565, 112237557, 112237550, 669529760, 112236665, 112236656, 108172721, 112236647, 112236667, 112236666, 112236683, 110198925, 110198943, 110198962, 111767422, 111866963, 112504966, 112504967, 112504949,
    1043827020, 112491968, 112491957, 112491964, 112491996, 669476299, 112195514, 112195503, 112507902, 1041933854, 112509668, 112509674, 1040907111, 112500577, 112500562, 112500585, 112495466, 112495461, 852399723],
  relation: [7076467, 9313155, 9313156, 9313163, 9313154, 9313164, 13923939, 9313158, 9313160, 1792521, 9312405, 9312406, 13931026, 13965034, 9312418, 9312419, 8596226, 9312411, 9312412, 13931024, 13931036, 7008087],
};
// Josefines gate and Thereses gate, along lines 17 and 18 (src/world/areas/homansbyen/).
const HOMANSBYEN = {
  way: [
    128846231, 128846229, 128846253, 128846238, 128846228, 128846237, 128846256, 128846257, 128846241, 128846234, 128846251, 128846240, 128846230, 120082985, 116970432, 116970439, 116970440, 116971011, 116971015, 116971010,
    116971022, 116971029, 116971020, 116269534, 116269532, 116269530, 116269523, 116269537, 116269519, 116269517, 116315274, 668983386, 116269529, 116315365, 116315341, 116315332, 116315281, 116315328, 116315321, 116315269,
    116315361, 116315298, 116315280, 116315347, 132690932, 668983378, 129376657, 129376627, 129376644, 129376611, 129376659, 129376622, 115015122, 115015116, 115015118, 115015123, 115015119, 115015117, 115013623, 115013644,
    115013631, 1040313623, 115013619, 115013639, 115013634, 115013615, 115013616, 115013620, 115013617, 115001473, 115001449, 115001475, 115001455, 115001493, 115001464, 114997194, 114997181, 114997186, 114997209, 115281645,
    672153450, 115281654, 115281641, 115281653, 115281651, 115300270, 115300360, 115300229, 672153428, 672153427, 115300392, 115300239, 672153452, 115300363, 115300267, 115300243, 1040313954, 1040313956, 115001486, 115013064,
    115013070, 115013074, 115013061, 114997789, 114997806, 114997784, 114997804, 114895822, 959177408, 114895754, 115215134, 115215131, 1040313772],
  relation: [1611580],
};
// Round the station at Majorstuen, and the roofs and sheds of the station itself (src/world/areas/majorstuen/).
const MAJORSTUEN = {
  way: [
    128799197, 128799175, 128799196, 128799204, 115920949, 115920947, 115920948, 115920952, 115920943, 115920944, 108956001, 108955995, 108955991, 109816448, 116049684, 116049680, 116049685, 129247488, 129247501, 108955994,
    115921925, 1580211263, 115921935, 1580211261, 1580211262, 108955997, 108955998, 115921014, 116315838,
  ],
};
for (const [short, street] of Object.entries({ kj: STREET, br: BRISKEBY, fr: FROGNER, gl: LOKKA, bi: BISLETT, ek: EKEBERG, af: AKERSHUS, sg: STORGATA, os: OSLOS, se: SENTRUM, ho: HOMANSBYEN, st: STORO, mj: MAJORSTUEN, no: NORTH, ws: WEST, el: EKLINE })) for (const [type, list] of Object.entries(street)) for (const n of list) {
  const e = osm.index.get(`${type}/${n}`);
  LANDMARKS.push({ id: `${short}-${n}`, [type]: n, h: Math.round(heightOf(e, area(geo.polygons(e)[0].outer)) * 10) / 10 });
}
north(osm.index, geo, area, new Set([...DEPOT_WAYS, ...LANDMARKS.map((l) => l.relation ?? l.way)]));
tveien(osm.index, new Set(LANDMARKS.map((l) => l.relation ?? l.way)));
west(osm.index, geo, area, new Set([...DEPOT_WAYS, ...LANDMARKS.map((l) => l.relation ?? l.way)]));

ekebergline(osm.index, geo, area, new Set([...DEPOT_WAYS, ...LANDMARKS.map((l) => l.relation ?? l.way)]));
intown(osm.index, geo, area, new Set([...DEPOT_WAYS, ...LANDMARKS.map((l) => l.relation ?? l.way)]));
eufemia(osm.index, new Set(LANDMARKS.map((l) => l.relation ?? l.way)));
{ const { seen, judged } = streetside(osm.index, geo, area, new Set([...DEPOT_WAYS, ...LANDMARKS.map((l) => l.relation ?? l.way)])); console.log(`houses beside the tracks: ${seen} as on photographs, ${judged} by use, size and height`); }
{ const { seen, judged } = streetside(osm.index, geo, area, new Set([...MODELLED, ...LANDMARKS.map((l) => l.relation ?? l.way)]), GRONLAND); console.log(`houses of Grønland: ${seen} as on photographs, ${judged} by use, size and height`); }
lawns(osm.index);

// ---------- railway ----------
const sites = depotSites(osm.index, geo);
const halls = sites.flatMap((d) => d.buildings.filter((b) => b.hall).map((b) => b.outer));
// Where the scenery models the metro by hand (tools/metro.mjs), its bridges are its own: the track on them is not cut off from the rest, as at
// Forskningsparken the platforms reach over the bridge, and a train must have them whole on its edge.
const handmade = scenery((f) => readFileSync(f, 'utf8'), heights.at);
stops14(osm.index, geo); // L14: a stop position OSM leaves out at Frognerseteren
const metroLaid = metroWays(osm.index, geo, heights.covered, new Set(JAR.ways)).map((w) => (w.tags.bridge && w.nodes.every((n) => handmade.own(...geo.pos(n))) ? { ...w, tags: { ...w.tags, bridge: undefined } } : w)).map(underLid); // EAST: the track under its lids
const graph = buildGraph(osm, geo, (way) => sites.find((d) => d.owns(way))?.id, heights.covered, metroLaid);
const { edges, paths, nodeIds } = graph;
// The metro's own track (tools/metro.mjs) comes last and does not touch the trams', so each is solved by itself: the trams' as before.
const T = edges.some((e) => e.third) ? edges.findIndex((e) => e.third) : edges.length, N = T ? Math.max(...edges.slice(0, T).flatMap((e) => [e.a, e.b])) + 1 : 0;
if (edges.slice(T).some((e) => !e.third || e.a < N || e.b < N || [...e.next.a, ...e.next.b].some((l) => l.edge < T))) throw new Error('metro track mixed in with the trams\'');
const tram = edges.slice(0, T), metro = edges.slice(T).map((e) => ({ ...e, a: e.a - N, b: e.b - N, next: Object.fromEntries(['a', 'b'].map((end) => [end, e.next[end].map((l) => ({ ...l, edge: l.edge - T }))])) }));
const back = () => metro.forEach((m, i) => Object.assign(edges[T + i], { xz: m.xz, length: m.length, y: m.y }));
const plan = smoothPlan(tram, N), metroPlan = smoothPlan(metro, nodeIds.length - N);
plan.nodes.push(...metroPlan.nodes); plan.moved = Math.max(plan.moved, metroPlan.moved); volvatMouths(metro, plan.nodes, N); back();
// On to Jar the rails lie on Kartverket's floor of the cutting (tools/jar.mjs), not on the land of the 50 m grid.
const nodeY = smoothHeights(tram, N, measured.at, [...measured.track, ...jarRails(), ...bekkestuaRails()], (x, z) => halls.some((h) => inside([x, z], h)));
log(dive(tram, nodeY)); // under Kolsåsbanen in the Øraker tunnel (tools/jar.mjs)
// Ground heights near the metro are only those of the 50 m grid; the tunnels lie well under the streets, and gradients are kept gentle. Where
// the scenery has the metro's rails by hand, they lie at its heights, and it draws them.
const pins = metro.flatMap((e) => e.xz.flatMap(([x, z]) => { const y = handmade.at(x, z); return y === undefined ? [] : [[x, z, y, true]]; }));
// WEST: on Kolsåsbanen and Røabanen past Røa the rails lie on Kartverket's floor of the real line (tools/kolsas.mjs).
pins.push(...kolsasRails());
// EAST: east of Tøyen the rails in the open lie on Kartverket's floor (tools/eastmetro.mjs), stopping short where it climbs to a tunnel's mouth.
pins.push(...eastRails(eastWays(osm.index, geo)));
// L14: so do lines 1 and 4 on Holmenkollbanen and Lambertseterbanen (tools/lines14.mjs), level at the platforms where the real floor nearly is.
{ const ends = (kind) => lines14Ways(osm.index, geo).filter((w) => w[kind]).flatMap((w) => [w.line[0], w.line.at(-1)]); pins.push(...rails14(ends('tunnel'), platformLines(osm.index, geo), ends('bridge'))); }
pins.push(...volvatRails(metro));
const metroY = () => smoothHeights(metro, nodeIds.length - N, measured.at, pins, () => false, { maxGrade: 0.07, deep: 16 });
let metroNodeY = metroY();
// Where a tunnel crosses under another (the turning loop at Stortinget under the main tracks), it goes down a whole tube under it and up again.
const under = beneath(metro);
if (under.pins.length) { pins.push(...under.pins); metroNodeY = metroY(); }
// A scrap of tunnel among the points by a portal, which the ground never lies deep enough over to hide its tube (LID in src/world/tracks.ts),
// would stand on the ground as a concrete box: such track is laid in the open, and the heights solved again. Longer tunnels get their ground
// heaped up over them (COVER in tools/world.mjs). Under a lid it stays a tunnel (lidded in tools/eastmetro.mjs).
const SHALLOW = 7.4, shallow = metro.flatMap((e, i) => (e.tunnel && !e.own && !e.segs.some((g) => lidded(g.way.id)) && e.length < 40 && Math.max(...e.xz.map(([x, z], k) => measured.at(x, z) - e.y[k])) < SHALLOW ? [i] : []));
if (shallow.length) { for (const i of shallow) metro[i].tunnel = edges[T + i].tunnel = false; metroNodeY = metroY(); }
// Røabanen from the portal at Volvat out to Hovseter lies in its cutting, under the land beside it (CUTTING in tools/metro.mjs). The short
// tunnel under the junction at Smestad is the roads' bridges over the cutting there.
const sunken = cutting(metro, CUTTING.ways.map((id) => geo.line(osm.index.get(`way/${id}`))), heights.at, platformLines(osm.index, geo), roa);
metro.forEach((e, i) => {
  const k = sunken.cut[i];
  if (!k.length || (e.tunnel && e.length >= 40)) return; // the tunnel out of Majorstuen ends at the cutting
  if (e.tunnel) metro[i].tunnel = edges[T + i].tunnel = false;
  const ranges = edges[T + i].cut = []; // pairs of first and last sample, as `own`
  for (const v of k) if (ranges.length && ranges.at(-1) === v - 1) ranges[ranges.length - 1] = v; else ranges.push(v, v);
  if (e.segs.every((g) => /^(crossover|connector)$/.test(g.way.tags.service))) edges[T + i].between = true;
});
pins.push(...sunken.pins); metroNodeY = metroY();
// EAST: east of Tøyen the rails lie on Kartverket's floor in the open, and the tunnels as high as their cover allows, at Ruter's gradients
// from their mouths and level through their stations (tools/eastmetro.mjs).
{
  const at = [...osm.index.values()].filter((n) => n.type === 'node' && n.tags?.public_transport === 'stop_position' && n.tags.subway === 'yes' && n.tags.name).map((n) => { const [x, z] = geo.pos(n.id); return { name: n.tags.name, x, z }; });
  log(eastLevels(metro, metroNodeY, heights.at, at, platformLines(osm.index, geo), eastWays(osm.index, geo)).join('\n'));
}
// Where one track crosses over another in the open, and roads cross on bridges, the heights are drawn apart (GRADES in tools/metro.mjs).
log(asOpen(metro, () => grades(metro, metroNodeY, handmade.own)).join('\n'));
// The Ring's tracks lie between walls where they go down beside Sognsvannsbanen's to their tunnel by Berg.
metro.forEach((e, i) => { const k = beside(metro, i); if (k.length) edges[T + i].cut = k; });
// The older tunnels lie straight between their stations, not as the land over them (tools/tubes.mjs). Those of the east, and the short one
// under Sørkedalsveien at Volvat, have heights of their own.
{
  const east = new Set(eastWays(osm.index, geo).map((w) => String(w.id))), at = [...osm.index.values()].filter((n) => n.type === 'node' && n.tags?.public_transport === 'stop_position' && n.tags.subway === 'yes' && n.tags.name).map((n) => { const [x, z] = geo.pos(n.id); return { name: n.tags.name, x, z }; });
  const mine = (e) => !e.segs.some((g) => east.has(String(g.way.id).split(/[/.]/)[0]) || lidded(g.way.id) || /Røabanen|Kolsåsbanen/.test(g.way.tags.name ?? ''));
  log(asOpen(metro, () => tubes(metro, metroNodeY, { ground: heights.at, own: handmade.own, stations: at, platforms: platformLines(osm.index, geo), mine })).join('\n'));
}
nodeY.push(...metroNodeY); back();
// WEST: the trams' link from Øraker and Kolsåsbanen are one track again where they meet, now that each is solved (joinUp in tools/metro.mjs).
const joined = joinUp(edges, plan.nodes, nodeY, nodeIds, new Set(SIDINGS.flatMap((id) => osm.index.get(`way/${id}`)?.nodes ?? [])));
joined.push(...onToBekkestua(edges, osm.routes, paths));
ownRanges(edges, handmade.own);
hump(tram);
viaduct(tram, nodeY);
joined.push(banks(edges));
for (const [i, e] of edges.entries()) { // normal direction: what the lines do, else what OSM says
  const dirs = new Set(paths.flatMap((p) => p.filter((l) => l.edge === i).map((l) => l.dir)));
  const tags = new Set(e.segs.map(({ way, d }) => ({ forward: d, backward: -d })[way.tags['railway:preferred_direction']] ?? 0));
  const said = dirs.size ? dirs : tags;
  e.way = said.size === 1 ? [...said][0] : 0;
}
metroDirections(edges);
const chains = buildChains(edges);
const { stops, lines, notes } = buildStops(osm, geo, graph, new Map(Object.entries(JAR.stops).map(([n, w]) => [+n, w])));
{ const m = metroStops(osm.index, geo, edges, stops.length); for (const q of m.stops) if (handmade.halls.has(q.name)) q.own = true; stops.push(...m.stops); notes.push(...m.notes); }
addLimits(edges, chains, osm.index, geo);
const signals = buildSignals(edges, chains, stops, osm.index, geo);
const { depots, notes: depotNotes } = buildDepots(edges, sites);
log(`track solved, ${edges.length} edges, moved at most ${plan.moved.toFixed(2)} m from OSM`);

// ---------- world ----------
const landmarks = LANDMARKS.map((l) => ({ ...l, shape: geo.polygons(osm.index.get(l.relation ? `relation/${l.relation}` : `way/${l.way}`))[0] }));
// Big Dipper's floor as a fine net of points, in the frame of src/world/areas/bigdipper/place.ts.
const shopFloor = Array.from({ length: 11 * 20 }, (_, i) => { const u = i % 11, v = Math.floor(i / 11); return [969.2 + 0.6273 * u - 0.7788 * v, 538.6 - 0.7788 * u - 0.6273 * v]; });
const ways = roadways({ index: osm.index, geo });
// The low platforms by the trams' own track lie on level land, and not in the bank behind them (Jar): the land is held there too, on the side they are.
for (const s of stops) {
  const e = edges[s.edge]; if (!e.metro || e.third || e.bank || !s.outline) continue;
  const n = e.xz.length - 1, mid = Math.round(((s.from + s.to) / 2 / e.length) * n), [x, z] = e.xz[mid], a = e.xz[mid - 1], b = e.xz[mid + 1], m = [0, 1].map((c) => s.outline.reduce((sum, v, i) => sum + (i % 2 === c ? v : 0), 0) / (s.outline.length / 2));
  e.floor = { from: Math.floor((s.from / e.length) * n), to: Math.ceil((s.to / e.length) * n), side: Math.sign((m[1] - z) * (b[0] - a[0]) - (m[0] - x) * (b[1] - a[1])) };
}
// CITY: the town away from the lines is made from tiles and heights of its own too, which nothing before this gets to see.
// By the tracks and the buildings that are made by hand the land stays as it was.
{
  const spots = new Set(), mark = (x, z, r) => { for (let i = Math.floor((x - r) / 50); i <= Math.floor((x + r) / 50); i++) for (let j = Math.floor((z - r) / 50); j <= Math.floor((z + r) / 50); j++) if (Math.hypot((i + 0.5) * 50 - x, (j + 0.5) * 50 - z) < r) spots.add(`${i}_${j}`); };
  for (const e of edges) if (!e.tunnel) e.xz.forEach(([x, z], k) => { if (k % 8 === 0) mark(x, z, 160); });
  for (const { shape } of landmarks) for (const [x, z] of shape.outer) mark(x, z, 160);
  for (const q of KEPT) mark(...q);
  land.learn(moreHeights(H), (x, z) => spots.has(`${Math.floor(x / 50)}_${Math.floor(z / 50)}`));
}
const city = cityChunks(), all = withTiles(osm), wide = new Map(ways); { const g = geometry(all.index); for (const [id, w] of roadways({ index: all.index, geo: g })) if (!wide.has(id)) wide.set(id, w); }
const surveyed = roadHeights(), world = buildWorld({ roadHeights: surveyed, osm: all, geo: geometry(all.index), city, more: newChunks(), edges, heights: lialand(bogland(heights)), ways: wide, low, skip: new Set([...DEPOT_WAYS, ...PARTS, ...LANDMARKS.map((l) => l.relation ?? l.way)]), yards: sites.flatMap((d) => (d.ring ? [d.ring] : [])), cellars: [{ y: 12.6, ring: shopFloor }], houses: landmarks.map(({ shape }) => shape.outer) });
if (surveyed?.unknown.size) log(`${surveyed.unknown.size} roads lie on the coarse land, as their heights are not known or their length has changed (ways ${[...surveyed.unknown].slice(0, 8).join(', ')}${surveyed.unknown.size > 8 ? ' ...' : ''}): build with ROAD_LINES=lines.json, then node tools/roadheights.mjs lines.json`);
log(`the ground round the bridges in the town away from the lines: ${bridgeland(world.chunks, world.chunkSize)} points`); // CITY
gardens(world.chunks, world.chunkSize);
westgardens(world.chunks, world.chunkSize);
ekgardens(world.chunks, world.chunkSize);
intowngardens(world.chunks, world.chunkSize);
tvgardens(world.chunks, world.chunkSize);
tvparts(world.chunks, world.chunkSize);
towers(world.chunks, world.chunkSize);
const grown = greenery(world.chunks, world.chunkSize, edges);
const round = (v) => Math.round(v * 10) / 10, ring = (r) => r.slice(0, -1).flatMap(([x, z]) => [round(x), round(z)]);

const link = ({ edge, dir }) => ({ edge, dir });
// Track of the metro's own that has the trams' wire over it besides the third rail, as OSM says: Kolsåsbanen from the link at Øraker to Bekkestua.
const wired = (e) => {
  if (!e.third) return false;
  const l = e.segs.map((g, k) => ({ d: Math.hypot(e.pts[k + 1][0] - e.pts[k][0], e.pts[k + 1][1] - e.pts[k][1]), on: /contact_line/.test(g.way.tags.electrified ?? '') }));
  return l.reduce((a, g) => a + (g.on ? g.d : -g.d), 0) > 0;
};
const buffers = new Set(nodeIds.flatMap((id, i) => (osm.index.get(`node/${id}`)?.tags?.railway === 'buffer_stop' ? [i] : [])));
const over = bridgesOver(edges, osm.index, geo, (w) => ways.get(w.id)?.w ?? (parseFloat(w.tags.width) || WIDTH[w.tags.highway.replace('_link', '')]), heightOf);
const network = {
  edges: edges.map((e) => ({
    a: e.a, b: e.b, length: e.length, p: e.xz.flat(), y: e.y, limits: e.limits, way: e.way, lines: e.lines,
    depot: e.depot, tunnel: e.tunnel || undefined, bridge: e.bridge || undefined, metro: e.metro || undefined, third: e.third || undefined, own: e.own, cut: e.cut, bank: e.bank, between: e.between, wire: wired(e) || undefined, next: { a: e.next.a.map(link), b: e.next.b.map(link) },
  })),
  nodes: plan.nodes.map(([x, z], i) => ({ x, y: nodeY[i], z, buffers: buffers.has(i) || undefined })),
  stops, lines, depots, signals,
  landmarks: landmarks.map(({ id, h, shape }) => ({ id, p: ring(shape.outer), o: shape.holes.map(ring), h, y: round(world.groundUnder(shape.outer)) })),
  chunks: [...world.chunks.keys()], chunkSize: world.chunkSize,
  over: over.bridges,
  mouths: mouths({ index: osm.index, geo, chunks: world.chunks, size: world.chunkSize, roadways: ways, skip: low }),
  places: [...PLACES, ...rows()].map(({ reach, p, all }) => ({ reach, p: p.flat(), all })),
};
const rails = new Set(); // squares of 20 m with a track above the ground, where bays for parked cars are painted inside Ring 2
for (const e of edges) if (!e.tunnel && !e.third) for (const [x, z] of e.xz) rails.add(`${Math.floor(x / 20)}_${Math.floor(z / 20)}`);
const parked = (x, z) => inside([x, z], AREAS[0].p) && [-40, -20, 0, 20, 40].some((a) => [-40, -20, 0, 20, 40].some((b) => rails.has(`${Math.floor((x + a) / 20)}_${Math.floor((z + b) / 20)}`)));
const lined = paintedBy(osm, all), painted = buildMarks({ osm: lined, geo: geometry(lined.index), chunks: world.chunks, size: world.chunkSize, ways: wide, parked });
log(`on the streets: ${painted.dashes} pieces of line, ${painted.arrows} arrows, ${painted.stops} stop lines, ${painted.bays} ends of parking bays`);
// Where only a metro tunnel passes, the chunk has its ground and streets and nothing else: the town there is not mapped as it is elsewhere.
// The streets must be there, or the sidewalks beside would take the chunk for one off the map, and lay theirs in its streets.
for (const k of world.bare) { if (city.has(k)) continue; const c = world.chunks.get(k); world.chunks.set(k, { terrain: c.terrain, buildings: [], roads: c.roads, areas: [], sea: c.sea, trees: [] }); }
{ const n = fill(world.chunks, world.chunkSize); log(`the town away from the lines: ${n.houses} houses, ${n.measured} of them measured, and ${n.streets} pieces of street and path, ${(n.metres / 1000).toFixed(0)} km`); } // CITY
await mkdir(`${OUT}/chunks`, { recursive: true });
let bytes = 0, largest = 0;
for (const [key, chunk] of world.chunks) { const n = await save(`${OUT}/chunks/${key}.json`, chunk); bytes += n; largest = Math.max(largest, n); }
const size = await save(`${OUT}/network.json`, network);
for (const f of await readdir(`${OUT}/chunks`)) if (!world.chunks.has(f.replace('.json', ''))) await unlink(`${OUT}/chunks/${f}`); // left over from an earlier build
log(`network.json ${(size / 1e6).toFixed(2)} MB, ${network.chunks.length} chunks, ${(bytes / 1e6).toFixed(1)} MB, largest ${(largest / 1e3).toFixed(0)} kB`);
// BUILDCACHE: a private map is whole, with the files other tools bake (the menu's backdrop, the timetable) as public/map has them.
if (OUT !== 'public/map') for (const f of ['backdrop.json', 'timetable.json']) if (existsSync(`public/map/${f}`) && (!existsSync(`${OUT}/${f}`) || statSync(`${OUT}/${f}`).mtimeMs < statSync(`public/map/${f}`).mtimeMs)) copyFileSync(`public/map/${f}`, `${OUT}/${f}`);
// Ruter's timetable for line 13 ends at Øraker: its trips go on to Bekkestua here (tools/bekkestua.mjs).
if (existsSync(`${OUT}/timetable.json`)) {
  const table = JSON.parse(readFileSync(`${OUT}/timetable.json`, 'utf8')), n = timetableBeyond(table, network);
  if (n) { await save(`${OUT}/timetable.json`, table); log(`timetable: ${n} trips of line 13 from Bekkestua`); }
}

// ---------- report ----------
const km = edges.reduce((a, e) => a + e.length, 0) / 1000, facing = edges.flatMap((e) => ['a', 'b'].map((n) => e.next[n].length > 1)).filter(Boolean).length;
console.log(`${km.toFixed(1)} km of track, ${edges.length} edges, ${nodeIds.length} nodes, ${facing} facing points, ${chains.length} through tracks, ${signals.length} signals, ${stops.length} stop sites (${stops.filter((s) => !s.lines.length).length} unserved)`);
for (const l of lines) for (const d of l.dirs) {
  const bad = d.path.slice(1).filter((p, i) => !ahead(edges, d.path[i]).some((n) => n.edge === p.edge && n.dir === p.dir)).length;
  console.log(`  ${l.id} ${d.from} > ${d.to}: ${(d.length / 1000).toFixed(1)} km, ${d.stops.length} stops, ${d.path.length} edges, ${bad} impossible moves`);
}
for (const n of [...notes, ...under.notes, ...sunken.notes, ...joined, ...over.notes, ...depotNotes, ...world.notes, ...grown]) console.log(' ', n);
log('done');
