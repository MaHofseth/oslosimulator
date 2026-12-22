// Records the stop announcements, and what people at Big Dipper say: PIPER=<folder> npm run voice. Run again when stop names change:
// it records what is missing. `npm run voice -- all` starts afresh, as after changing a text or a voice.
// Browsers do not always use the voice they are asked for, so the game plays these files instead.
//
// The voices are speakers of no_NO-nvcc-medium (huggingface.co/rhasspy/piper-voices), trained on recordings the National Library
// of Norway gives away (CC0). <folder>/voices holds its .onnx and .onnx.json, <folder>/venv a Python with piper-tts. Not macOS's
// own voices: Apple lets nobody publish those.
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { LINES, lineFile } from '../src/shop/lines.ts';
import { voiceFile } from '../src/voicefile.ts';
import { metroEnds } from '../src/sim/metroplan.ts';

const { PIPER } = process.env, OUT = 'public/voice', ANNOUNCER = '3', ASSISTANT = '8', BOSS = '6'; // KON, KMN and MON
if (!PIPER) throw new Error('Say where Piper is: PIPER=<folder> npm run voice');
const net = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
// The metro's lines are laid when the game loads (src/sim/metrolines.ts), so their ends come from the plan.
const names = new Set(net.stops.map((s) => s.name)), ends = new Set([...net.lines.flatMap((l) => l.dirs.map((d) => net.stops[d.stops.at(-1)].name)), ...metroEnds()]);
const texts = new Map();
for (const n of names) texts.set(voiceFile(n, false), [`Neste stopp: ${n}.`, ANNOUNCER]);
for (const n of ends) texts.set(voiceFile(n, true), [`${n}. Endestasjon.`, ANNOUNCER]);
if (texts.size !== names.size + ends.size) throw new Error('Two stops share a file name');
for (const [id, [text]] of Object.entries(LINES)) texts.set(lineFile(id), [text, id.startsWith('boss') ? BOSS : ASSISTANT]);
if (process.argv.includes('all')) rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (!texts.has(f)) rmSync(join(OUT, f)); // stops that are gone
const todo = [...texts].filter(([file]) => !existsSync(join(OUT, file))), run = promisify(execFile), made = todo.length;
await Promise.all([1, 2, 3, 4].map(async (n) => {
  const raw = join(tmpdir(), `tram-voice-${process.pid}-${n}.wav`);
  for (let next = todo.shift(); next; next = todo.shift()) {
    const [file, [text, who]] = next;
    await run(join(PIPER, 'venv/bin/python'), ['-I', '-m', 'piper', '-m', join(PIPER, 'voices/no_NO-nvcc-medium.onnx'), '-s', who, '-f', raw, '--', text]);
    await run('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '48000', raw, join(OUT, file)]);
  }
  rmSync(raw, { force: true });
}));
console.log(`${made} new of ${texts.size} recordings in ${OUT}`);
