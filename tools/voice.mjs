// Records what the loudspeakers say on the trams, the metro and its platforms, and what people at Big Dipper say: PIPER=<folder> npm run
// voice. Run again when stop names change: it records what is missing. `npm run voice -- all` says everything afresh, and `-- Solli Røa`
// just those, as after changing tools/pronounce.mjs.
//
// The loudspeakers say a stop's name and no more, after a chime (src/sound/speaker.ts), as Ruter's do: see src/sim/calls.ts. The other
// words are pieces of their own, put together in the game.
//
// The voices are speakers of no_NO-nvcc-medium (huggingface.co/rhasspy/piper-voices), trained on recordings the National Library
// of Norway gives away (CC0). None is made to sound like Ruter's own. <folder>/voices holds its .onnx and .onnx.json, <folder>/venv a Python
// with piper-tts. Not macOS's own voices: Apple lets nobody publish those.
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { LINES, lineFile } from '../src/shop/lines.ts';
import { lineVoice, PHRASES, voiceFile } from '../src/voicefile.ts';
import { METRO_PLAN } from '../src/sim/metroplan.ts';
import { SAID } from './pronounce.mjs';

const { PIPER, VOICE_OUT: OUT = 'public/voice' } = process.env, ANNOUNCER = '3', ASSISTANT = '8', BOSS = '6'; // KON, KMN and MON
if (!PIPER) throw new Error('Say where Piper is: PIPER=<folder> npm run voice');
const net = JSON.parse(readFileSync('public/map/network.json', 'utf8')), asked = process.argv.slice(2), all = asked.includes('all');
// The metro's lines are laid when the game loads (src/sim/metrolines.ts), so they come from the plan.
const names = new Set([...net.stops.map((s) => s.name), ...METRO_PLAN.flatMap((l) => l.stations)]), lines = new Set([...net.lines, ...METRO_PLAN].map((l) => l.id));
for (const n of [...Object.keys(SAID), ...asked]) if (n !== 'all' && !names.has(n)) throw new Error(`No stop is called ${n}`);
const texts = new Map();
for (const n of names) texts.set(voiceFile(n), { who: ANNOUNCER, ...(SAID[n] ? { said: SAID[n] } : { text: `${n}.` }) });
if (texts.size !== names.size) throw new Error('Two stops share a file name');
for (const l of lines) texts.set(lineVoice(l), { who: ANNOUNCER, text: `Linje ${l}.` });
for (const [file, text] of Object.entries(PHRASES)) texts.set(file, { who: ANNOUNCER, text });
for (const [id, [text]] of Object.entries(LINES)) texts.set(lineFile(id), { who: id.startsWith('boss') ? BOSS : ASSISTANT, text, plain: true });
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (!texts.has(f)) rmSync(join(OUT, f)); // stops that are gone
const again = new Set(asked.map((n) => voiceFile(n))), todo = [...texts].filter(([file]) => all || again.has(file) || !existsSync(join(OUT, file)));
if (todo.length) {
  const run = promisify(execFile), raw = mkdtempSync(join(tmpdir(), 'tram-voice-')), list = join(raw, 'list.json'), wav = (file) => join(raw, file.replace('.m4a', '.wav'));
  writeFileSync(list, JSON.stringify(todo.map(([file, how]) => ({ out: wav(file), ...how }))));
  await run(join(PIPER, 'venv/bin/python'), ['-I', 'tools/voice.py', join(PIPER, 'voices/no_NO-nvcc-medium.onnx'), list], { maxBuffer: 1e8 });
  for (const [file] of todo) await run('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '40000', wav(file), join(OUT, file)]);
  rmSync(raw, { recursive: true, force: true });
}
console.log(`${todo.length} new of ${texts.size} recordings in ${OUT}`);
