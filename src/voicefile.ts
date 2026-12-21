/** File name of a recorded announcement. Also used by tools/voice.mjs, so it must run in Node without a build. */
export const voiceFile = (stop: string, last: boolean): string =>
  `${stop.toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a').replace(/é/g, 'e').replace(/[^a-z0-9]+/g, '-')}${last ? '-end' : ''}.m4a`;

/** Stops with no recording yet, so only the chime plays there. Jar came with the link from Øraker after Piper was last set up, and the
 *  metro's stations that no tram serves with it: record them with `PIPER=<folder> npm run voice` and take them off this list (the tests
 *  fail once the file exists). */
export const UNRECORDED: readonly string[] = ['jar.m4a', 'froen.m4a', 'stortinget.m4a', 'gronland.m4a', 'toyen.m4a', 'loren.m4a', 'sinsen.m4a', 'nydalen.m4a', 'ulleval-stadion.m4a', 'blindern.m4a',
  'hasle.m4a', 'okern.m4a', 'rislokka.m4a', 'vollebekk.m4a', 'linderud.m4a', 'veitvet.m4a', 'rodtvet.m4a', 'kalbakken.m4a', 'ammerud.m4a', 'grorud.m4a', 'romsas.m4a', 'rommen.m4a', 'stovner.m4a', 'vestli.m4a',
  'berg.m4a', 'tasen.m4a', 'osthorn.m4a', 'holstein.m4a', 'kringsja.m4a', 'sognsvann.m4a',
  'borgen.m4a', 'smestad.m4a', 'makrellbekken.m4a', 'holmen.m4a', 'hovseter.m4a', 'roa.m4a', 'ekraveien.m4a'];
