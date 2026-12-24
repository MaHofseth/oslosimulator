"""Says what tools/voice.mjs asks for: `voice.py <model.onnx> <list.json>`, a list of {out, text or said (phonemes), who, plain}.

Each is said five times, as the voice never says a thing twice alike, and the one of middling length is kept: the odd ones out are those
where it stumbles. The quiet at either end is cut off, soft syllables are lifted towards the loud ones as an announcement's are, and all are
made equally loud, so that no stop shouts. `plain` leaves a recording as the voice made it.
"""
import json
import sys
import wave

import numpy as np
from piper import PiperVoice, SynthesisConfig

TAKES, LOUD, PEAK = 5, 0.12, 0.89
# A name on its own, and a whole sentence, which the voice would otherwise hurry through: the voice's own pace is 1.3.
NAME, SENTENCE = 1.65, 2.1

voice = PiperVoice.load(sys.argv[1])
rate = voice.config.sample_rate


def say(item):
    config = SynthesisConfig(speaker_id=int(item['who']), length_scale=SENTENCE if len(item.get('text', '')) > 30 else NAME, noise_scale=0.45, noise_w_scale=0.4)
    parts = [list(item['said'] + '.')] if 'said' in item else voice.phonemize(item['text'])
    out = []
    for part in parts:
        made = voice.phoneme_ids_to_audio(voice.phonemes_to_ids(part), config)
        out.append(made[0] if isinstance(made, tuple) else made)
    return np.concatenate(out)


def loudness(x, seconds):
    """How loud it is around each sample."""
    n = max(1, int(seconds * rate))
    sums = np.concatenate([np.zeros(1), np.cumsum(np.pad(x.astype(np.float64) ** 2, (n // 2, n - n // 2)))])
    return np.sqrt(np.maximum(0, sums[n:n + len(x)] - sums[:len(x)]) / n)


def finish(x):
    level = loudness(x, 0.02)
    heard = np.nonzero(level > level.max() * 0.012)[0]
    x = x[max(0, heard[0] - int(0.015 * rate)):heard[-1] + int(0.05 * rate)].astype(np.float64)
    level = loudness(x, 0.06)
    x = x * (np.maximum(level, level.max() * 0.08) / level.max()) ** -0.35
    level = loudness(x, 0.03)
    x *= LOUD / np.sqrt(np.mean(x[level > level.max() * 0.2] ** 2))
    over = np.abs(x) > 0.6
    x[over] = np.sign(x[over]) * (0.6 + (PEAK - 0.6) * np.tanh((np.abs(x[over]) - 0.6) / (PEAK - 0.6)))
    edge = int(0.012 * rate)
    x[:edge] *= np.linspace(0, 1, edge)
    x[-3 * edge:] *= np.linspace(1, 0, 3 * edge)
    return x


for item in json.load(open(sys.argv[2], encoding='utf-8')):
    if item.get('plain'):
        made = np.concatenate([c.audio_float_array for c in voice.synthesize(item['text'], SynthesisConfig(speaker_id=int(item['who'])))])
    else:
        made = finish(sorted((say(item) for _ in range(TAKES)), key=len)[TAKES // 2])
    with wave.open(item['out'], 'wb') as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(rate)
        f.writeframes((np.clip(made, -1, 1) * 32767).astype('<i2').tobytes())
