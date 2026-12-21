/** File name of a recorded announcement. Also used by tools/voice.mjs, so it must run in Node without a build. */
export const voiceFile = (stop: string, last: boolean): string =>
  `${stop.toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a').replace(/é/g, 'e').replace(/[^a-z0-9]+/g, '-')}${last ? '-end' : ''}.m4a`;

/** Stops with no recording yet, so only the chime plays there. Jar came with the link from Øraker after Piper was last set up:
 *  record it with `PIPER=<folder> npm run voice` and take it off this list (the tests fail once the file exists). */
export const UNRECORDED: readonly string[] = ['jar.m4a'];
