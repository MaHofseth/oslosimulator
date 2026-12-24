/** File name of the recording that says a stop's name, and nothing else. Also used by tools/voice.mjs, so it must run in Node without a build. */
export const voiceFile = (stop: string): string =>
  `${stop.toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a').replace(/é/g, 'e').replace(/[^a-z0-9]+/g, '-')}.m4a`;
/** And of the one that says "Linje 17". */
export const lineVoice = (line: string): string => `linje-${line}.m4a`;

/** What else the loudspeakers say. */
export const PHRASES = {
  'siste-stasjon.m4a': 'Siste stasjon.',
  'siste-holdeplass.m4a': 'Siste holdeplass.',
  /** Where the platform curves away from the doors. */
  'avstand.m4a': 'Vær oppmerksom på avstanden mellom tog og plattform.',
  /** On the platforms at Majorstuen, where it is crowded. */
  'hele-plattformen.m4a': 'Vennligst bruk hele plattformen, og fordel dere på alle dørene.',
} as const;
export type Phrase = keyof typeof PHRASES;

/** Stops with no recording yet, so only the chime plays there. Record new ones with `PIPER=<folder> npm run voice` and take them off this
 *  list (the tests fail once the file exists). */
export const UNRECORDED: readonly string[] = [];
