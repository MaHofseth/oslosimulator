/** File name of a recorded announcement. Also used by tools/voice.mjs, so it must run in Node without a build. */
export const voiceFile = (stop: string, last: boolean): string =>
  `${stop.toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a').replace(/é/g, 'e').replace(/[^a-z0-9]+/g, '-')}${last ? '-end' : ''}.m4a`;
