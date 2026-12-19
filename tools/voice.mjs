// Records the stop announcements, and what the assistant at Big Dipper says, with the Norwegian voice of macOS (npm run voice). Run again when stop names change:
// it records what is missing. `npm run voice -- all` starts afresh, as after changing a text or the voice.
// Browsers do not always use the voice they are asked for, so the game plays these files instead.
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { LINES, lineFile } from '../src/shop/lines.ts';
import { voiceFile } from '../src/voicefile.ts';

const VOICE = 'Nora (Norwegian Bokmål (Norway))', OUT = 'public/voice';
if (!execFileSync('say', ['-v', '?'], { encoding: 'utf8' }).includes(VOICE)) throw new Error('Nora is not installed. Add it under System Settings, Accessibility, Spoken Content.');
const net = JSON.parse(readFileSync('public/map/network.json', 'utf8'));
const names = new Set(net.stops.map((s) => s.name)), ends = new Set(net.lines.flatMap((l) => l.dirs.map((d) => net.stops[d.stops.at(-1)].name)));
const texts = new Map();
for (const n of names) texts.set(voiceFile(n, false), `Neste stopp: ${n}`);
for (const n of ends) texts.set(voiceFile(n, true), `${n}. Endestasjon.`);
if (texts.size !== names.size + ends.size) throw new Error('Two stops share a file name');
for (const [id, [text]] of Object.entries(LINES)) texts.set(lineFile(id), text);
if (process.argv.includes('all')) rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (!texts.has(f)) rmSync(join(OUT, f)); // stops that are gone
/**
 * The boss. With PIPER=<folder> it is a man: speaker MON of the Piper voice no_NO-nvcc-medium (huggingface.co/rhasspy/piper-voices),
 * which lies in <folder>/voices, while the program is in <folder>/venv (pip install piper-tts). Without it, Nora has to do.
 */
async function boss(raw, text) {
  const { PIPER } = process.env;
  if (PIPER) return run(join(PIPER, 'venv/bin/python'), ['-I', '-m', 'piper', '-m', join(PIPER, 'voices/no_NO-nvcc-medium.onnx'), '-s', '6', '-f', raw, '--', text]);
  await run('say', ['-v', VOICE, '-r', '225', '--file-format=WAVE', '--data-format=LEI16@22050', '-o', raw, text]);
  deepen(raw);
}
/** Read fast and played slowly, hers is an older man's voice. */
function deepen(file) {
  const wav = readFileSync(file), fmt = wav.indexOf('fmt '), rate = Math.round(wav.readUInt32LE(fmt + 12) * 0.72);
  wav.writeUInt32LE(rate, fmt + 12); wav.writeUInt32LE(rate * 2, fmt + 16);
  writeFileSync(file, wav);
}
const todo = [...texts].filter(([file]) => !existsSync(join(OUT, file))), run = promisify(execFile), made = todo.length;
await Promise.all([1, 2, 3, 4].map(async (n) => {
  const raw = join(tmpdir(), `tram-voice-${process.pid}-${n}.wav`);
  for (let next = todo.shift(); next; next = todo.shift()) {
    const [file, text] = next;
    if (file.startsWith('shop-boss')) await boss(raw, text);
    else await run('say', ['-v', VOICE, '-r', file.startsWith('shop-') ? '185' : '165', '--file-format=WAVE', '--data-format=LEI16@22050', '-o', raw, text]);
    await run('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '48000', raw, join(OUT, file)]);
  }
  rmSync(raw, { force: true });
}));
console.log(`${made} new of ${texts.size} recordings in ${OUT}`);
