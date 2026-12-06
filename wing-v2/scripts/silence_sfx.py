"""The Silence Seller: sound effects, synthesised here (no samples, no licences), laid under Araby's voice.

python3 scripts/silence_sfx.py  ->  public/silence/mix.wav (voice + effects, 24 kHz stereo)

Channel rule: voice only, no music; light SFX under the voice. The voice is left untouched (its samples are copied as
they are, at its own 24 kHz) and the effects are added under it, ducked 4 dB while a word is spoken. Each event sits on
a word of src/films/silence/words.json, so the timing follows the narration.
"""
import json
import os
import sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import wing2_sfx as K  # noqa: E402  (the synth kit: whoosh, engine, clink, pop, laugh, steam, thud, ticks, bell, crickets ...)

SR = K.SR
ROOT = os.path.dirname(HERE)
PUB = os.path.join(ROOT, 'public', 'silence')
WORDS = json.load(open(os.path.join(ROOT, 'src', 'films', 'silence', 'words.json'), encoding='utf-8'))
rng = np.random.default_rng(5151)
DUR = 51.27


def T(i):
    return WORDS[i]['s']


def t_(d):
    return np.arange(int(d * SR)) / SR


def noise(d):
    return rng.standard_normal(int(d * SR))


# ---------------------------------------------------------------- this film's own
def shout_crowd(d=1.7, voices=6, f0=170):
    """a street of people shouting: voiced bursts at different pitches and rhythms"""
    n = int(d * SR)
    out = np.zeros(n)
    t = t_(d)
    for v in range(voices):
        f = f0 * (0.8 + 0.6 * rng.random()) * (1 + 0.06 * np.sin(2 * np.pi * (2 + rng.random() * 3) * t))
        ph = 2 * np.pi * np.cumsum(f) / SR
        x = sum((1 / h) * np.sin(h * ph) for h in range(1, 10))
        x = K.bp(x, 350, 3200) + 0.25 * K.bp(noise(d), 900, 3500)
        rate = 2.5 + 2.5 * rng.random()
        gate = np.clip(np.sin(2 * np.pi * rate * t + rng.random() * 6), 0, 1) ** 0.7
        out += x * gate * (0.6 + 0.4 * rng.random())
    return K.norm(out * K.env(n, 0.08, 0.2))


def babble(d=2.0):
    return K.norm(K.lp(shout_crowd(d, 8, 140), 900) * 0.8)


def steps(d=0.8, rate=3.0, hi=1200, seed=0):
    out = np.zeros(int(d * SR))
    k = 0
    while k / rate < d - 0.1:
        a = int(k / rate * SR)
        th = K.thud(0.12)
        th = K.lp(th, hi)
        out[a:a + len(th)] += th[: len(out) - a] * (0.8 if k % 2 else 1)
        k += 1
    return K.norm(out)


def fire(d=0.6):
    t = t_(d)
    x = K.lp(noise(d), 700) * (0.7 + 0.3 * np.sin(2 * np.pi * 7 * t))
    x += 0.4 * K.bp(noise(d), 1500, 4000) * (rng.random(len(t)) > 0.995) * 6
    return K.norm(x * K.env(len(t), 0.05, 0.03))


def rooster(d=1.25):
    """cock-a-doodle: four voiced syllables, rising then a long high one; cut off hard at the end (silenced)"""
    out = []
    for f, dd in ((520, 0.16), (640, 0.14), (700, 0.16), (860, d - 0.46)):
        t = t_(dd)
        ff = f * (1 + 0.05 * np.sin(2 * np.pi * 7 * t)) * (1 + 0.15 * (t / dd))
        ph = 2 * np.pi * np.cumsum(ff) / SR
        x = sum((0.8 ** h) * np.sin(h * ph) for h in range(1, 8))
        x = K.bp(x, 400, 4500) + 0.08 * K.bp(rng.standard_normal(len(t)), 1500, 5000)
        out.append(x * K.env(len(t), 0.02, 0.01))
    y = np.concatenate(out)
    return K.norm(y)


def chirps(d=1.2, n=5):
    out = np.zeros(int(d * SR))
    for i in range(n):
        dd = 0.08 + 0.05 * rng.random()
        t = t_(dd)
        f = (3200 + 1200 * rng.random()) * (1 + 0.4 * np.sin(np.pi * t / dd))
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / dd) ** 2
        a = int(rng.random() * (d - 0.2) * SR)
        out[a:a + len(x)] += x
    return K.norm(out)


def drums(d=1.8, rate=6.0):
    out = np.zeros(int(d * SR))
    k = 0
    while k / rate < d - 0.2:
        a = int(k / rate * SR)
        h = K.hit(70 + 25 * (k % 3), 0.35) * (1 if k % 2 == 0 else 0.7)
        out[a:a + len(h)] += h[: len(out) - a]
        k += 1
    return K.norm(out)


def honk(d=0.5, f=330):
    t = t_(d)
    x = np.sign(np.sin(2 * np.pi * f * t)) * 0.6 + np.sign(np.sin(2 * np.pi * f * 1.26 * t)) * 0.4
    return K.norm(K.lp(x, 2200) * K.env(len(t), 0.02, 0.06))


def honks(d=1.5, n=4):
    out = np.zeros(int(d * SR))
    for i in range(n):
        h = honk(0.22 + 0.15 * rng.random(), 260 + 140 * rng.random())
        a = int((i / n) * (d - 0.4) * SR)
        out[a:a + len(h)] += h * (0.7 + 0.3 * rng.random())
    return K.norm(out)


def whistle(d=0.7, f=2600):
    t = t_(d)
    ff = f * (1 + 0.04 * np.sign(np.sin(2 * np.pi * 28 * t)))
    x = np.sin(2 * np.pi * np.cumsum(ff) / SR) + 0.15 * K.bp(noise(d), 2000, 6000)
    return K.norm(x * K.env(len(t), 0.02, 0.08))


def coins(d=0.8, n=8, hi=1.0):
    out = np.zeros(int((d + 0.45) * SR))
    for i in range(n):
        c = K.clink() * 0.5
        c = resample_poly(c, 100, int(100 * (0.8 + 0.5 * rng.random()) * hi))[: int(0.4 * SR)]
        a = int(rng.random() * d * SR)
        out[a:a + len(c)] += c * (0.4 + 0.6 * rng.random())
    return K.norm(out)


def tick(d=0.9, rate=2.0):
    out = np.zeros(int(d * SR))
    c = K.clack(1)
    k = 0
    while k / rate < d - 0.1:
        a = int(k / rate * SR)
        out[a:a + len(c)] += c[: len(out) - a] * (1 if k % 2 == 0 else 0.7)
        k += 1
    return K.norm(out)


def ant_steps(d=1.4):
    out = np.zeros(int(d * SR))
    k = 0
    while k * 0.09 < d - 0.05:
        a = int(k * 0.09 * SR)
        c = K.hp(rng.standard_normal(int(0.006 * SR)), 5000) * np.exp(-t_(0.006) * 600)
        out[a:a + len(c)] += c * (0.6 + 0.4 * rng.random())
        k += 1
    return K.norm(out)


def mix_at(fx, x, at, db):
    a = int(max(0, at) * SR)
    if a >= len(fx):
        return
    seg = x[: len(fx) - a] * 10 ** (db / 20)
    fx[a:a + len(seg)] += seg


EVENTS = [
    # opening: a town shouting, the man appears
    (shout_crowd(1.85), 0.0, -25),
    (steps(0.8, 3.2), T(6) + 0.02, -27),
    (K.clink(), T(9) + 0.15, -27),
    (K.clink(), T(11) + 0.1, -29),
    (K.clack(1), T(15) + 0.05, -27),
    (K.crowd_laugh(1.0), T(17) + 0.1, -22),
    (shout_crowd(1.2, 1, 210), T(20) + 0.05, -26),
    (K.clink(), T(25) + 0.2, -27),
    (K.steam(0.7), T(29), -25),
    # the baker buys and opens: coin, cork pop, the hush
    (coins(0.4, 2, 1.3), T(38) + 0.2, -26),
    (K.pop(900, 220, 0.18), T(40) + 0.02, -17),
    (K.whoosh(0.6, 2000, 300), T(40) + 0.05, -25),
    (fire(T(42) + 0.06 - T(41)), T(41) - 0.05, -22),
    (shout_crowd(T(44) + 0.05 - T(43), 3, 320), T(43) - 0.02, -26),
    (rooster(T(50) + 0.02 - T(46) + 0.1), T(46) - 0.1, -21),
    # next day: the queue, the counter, the quiet town, the ant, the money
    (K.whoosh(0.5, 400, 1600), T(51) - 0.25, -30),
    (babble(1.8), T(51) + 0.05, -32),
    (K.clack(2, 0.05), T(57) + 0.02, -23),
    (K.clack(2, 0.05), T(59) + 0.0, -23),
    (coins(0.6, 6), T(59) + 0.05, -28),
    (chirps(1.1, 4), T(60) + 0.05, -30),
    (ant_steps(1.4), T(67), -27),
    (coins(1.2, 12, 0.9), T(70) + 0.05, -25),
    # night: the girl, the clock, the truck
    (tick(0.95, 2.2), T(80), -25),
    (K.crickets(1.1), T(83), -29),
    (K.engine(1.9, 46), T(86), -21),
    (drums(0.9, 6), T(94), -22),
    (honks(0.8, 3), T(95) + 0.02, -24),
    (whistle(0.6), T(96) + 0.03, -26),
    (K.engine(1.5, 52), T(97), -22),
    (honks(1.3, 4), T(102) + 0.1, -23),
    (drums(1.2, 7), T(102) + 0.2, -24),
    # the reveal
    (K.riser(0.9, 120, 400), T(106) + 0.6, -30),
    (drums(1.5, 6.5), T(112), -24),
    (coins(0.4, 2, 1.2), T(119), -27),
    (K.clink(), T(122), -28),
    # dawn: she runs, the baker tells everyone, he runs off
    (steps(1.0, 6.0, 1800), T(124) + 0.1, -26),
    (babble(1.4), T(132) + 0.1, -28),
    (steps(1.5, 5.5), T(136) + 0.05, -25),
    (chirps(1.0, 4), T(139), -30),
    # a week later, another town
    (K.whoosh(0.6, 400, 1600), T(140) - 0.3, -30),
    (shout_crowd(DUR - T(142) + 0.1, 6, 175), T(142) - 0.05, -27),
    (steps(1.5, 3.2), T(149) + 0.02, -28),
]


def main():
    sr, raw = wavfile.read(os.path.join(PUB, 'voice.wav'))
    v = raw.astype(np.float64)
    if v.ndim > 1:
        v = v.mean(axis=1)
    if np.issubdtype(raw.dtype, np.integer):
        v /= 32768.0
    if sr != SR:
        v = resample_poly(v, SR, sr)
    n = len(v)
    fx = np.zeros(n)
    for x, at, db in EVENTS:
        mix_at(fx, x, at, db)
    duck = np.ones(n)
    for w in WORDS:
        a, b = int(w['s'] * SR), int(w['e'] * SR)
        duck[a:b] = 10 ** (-4 / 20)
    duck = K.lp(duck, 8, 1)
    fx *= duck
    room = 0.99 - np.abs(v)
    over = np.abs(fx) > np.maximum(room, 0)
    fx[over] = np.sign(fx[over]) * np.maximum(room[over], 0)
    mix = v + fx
    out = np.stack([mix, mix], axis=1)
    wavfile.write(os.path.join(PUB, 'mix.wav'), SR, np.clip(np.round(out * 32768), -32768, 32767).astype(np.int16))
    wavfile.write(os.path.join(ROOT, 'out', 'silence_fx_only.wav'), SR, (np.clip(fx, -1, 1) * 32767).astype(np.int16))
    print(f'{len(EVENTS)} effects, voice peak {np.max(np.abs(v)):.3f}, fx peak {np.max(np.abs(fx)):.3f}, mix {n / SR:.3f} s -> public/silence/mix.wav')


if __name__ == '__main__':
    main()
