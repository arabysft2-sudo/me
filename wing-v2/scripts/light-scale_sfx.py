"""Light Scale (ميزان الخفة): synthesised light SFX under untouched voice.wav."""
import json
import os
import sys
import numpy as np
from scipy.io import wavfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import wing2_sfx as K  # noqa: E402

SR = K.SR
ROOT = os.path.dirname(HERE)
VOICE_PATH = os.path.join(ROOT, 'public', 'light-scale', 'voice.wav')
WORDS_PATH = os.path.join(ROOT, 'src', 'films', 'light-scale', 'words.json')
OUT_PATH = os.path.join(ROOT, 'public', 'light-scale', 'mix.wav')


def main():
    sr, raw = wavfile.read(VOICE_PATH)
    assert sr == SR, f"Expected {SR} Hz, got {sr}"
    voice = raw.astype(np.float32) / 32768.0
    if voice.ndim == 2:
        voice = voice.mean(axis=1)
    n = len(voice)
    sfx = np.zeros(n, dtype=np.float32)

    with open(WORDS_PATH, 'r', encoding='utf-8') as f:
        words = json.load(f)

    def place(t_sec, clip, gain=0.14):
        idx = int(t_sec * SR)
        if idx >= n:
            return
        end = min(n, idx + len(clip))
        sfx[idx:end] += clip[:end - idx] * gain

    # Key beats synced to words.json
    place(words[4]['s'], K.thud(0.18), 0.14)         # Makram sets scale
    place(words[14]['s'], K.ticks(0.8, 12), 0.10)    # 10 kg in 5 sec
    place(words[19]['s'], K.clink(), 0.14)           # 10 qirsh foly coin
    place(words[24]['s'], K.laugh(), 0.12)           # Shawky laughs
    place(words[44]['s'], K.thud(0.14), 0.12)        # Shawky steps on scale
    place(words[49]['s'], K.whoosh(0.35), 0.14)      # Needle drops -10
    place(words[69]['s'], K.clink(), 0.14)           # 100 / 1000 coins
    place(words[74]['s'], K.clink(), 0.15)           # Richest man coins
    place(words[88]['s'], K.ticks(0.6, 8), 0.10)     # Clock 3:00
    place(words[96]['s'], K.thud(0.12), 0.12)        # Heel presses pedal
    place(words[107]['s'], K.whoosh(0.3), 0.15)      # Loly pushes panel
    place(words[114]['s'], K.bell(), 0.08)           # Idea reveal
    place(words[135]['s'], K.pop(), 0.14)            # Broken spring
    place(words[145]['s'], K.whoosh(0.4), 0.14)      # Makram flees

    # Duck SFX by 4 dB while a word is spoken
    duck = np.ones(n, dtype=np.float32)
    for w in words:
        i0 = max(0, int(w['s'] * SR))
        i1 = min(n, int(w['e'] * SR))
        duck[i0:i1] = 0.63  # -4 dB
    sfx *= duck

    # Keep SFX RMS >= 12 dB below voice RMS
    v_rms = float(np.sqrt(np.mean(voice ** 2)) + 1e-9)
    s_rms = float(np.sqrt(np.mean(sfx ** 2)) + 1e-9)
    if s_rms > v_rms * 0.22:
        sfx *= (v_rms * 0.22) / s_rms

    mix = np.stack([voice + sfx, voice + sfx], axis=1)
    peak = float(np.max(np.abs(mix)))
    if peak > 0.89:
        mix *= 0.89 / peak  # < -1 dBFS

    out_i16 = np.clip(mix * 32767.0, -32767, 32767).astype(np.int16)
    wavfile.write(OUT_PATH, SR, out_i16)
    print(f"Wrote {OUT_PATH} ({n/SR:.2f}s, peak={np.max(np.abs(mix)):.3f})")


if __name__ == '__main__':
    main()
