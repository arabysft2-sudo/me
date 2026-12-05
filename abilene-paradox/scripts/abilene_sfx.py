"""The Abilene Paradox: sound effects, synthesised here (no samples, no licences), and the mix with Araby's voice.

python3 scripts/abilene_sfx.py   ->  public/abilene/sfx/*.wav (each effect) and public/abilene/mix.wav (voice + effects)

Voice only, no music (the channel's rule); the effects sit well under the voice, on the story's actions and on a few
cuts. Each event is placed on a word of words.json (its start) plus an offset, so a new take moves them with it.
"""
import json
import os
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, resample_poly

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PUB = os.path.join(ROOT, 'public', 'abilene')
WORDS = json.load(open(os.path.join(ROOT, 'src', 'films', 'abilene', 'words.json')))
rng = np.random.default_rng(1974)


def T(i):
    return WORDS[i]['s']


def t_(d):
    return np.arange(int(d * SR)) / SR


def env(n, a=0.01, r=0.1):
    e = np.ones(n)
    na, nr = max(1, int(a * SR)), max(1, int(r * SR))
    na, nr = min(na, n), min(nr, n)
    e[:na] = np.linspace(0, 1, na)
    e[-nr:] *= np.linspace(1, 0, nr)
    return e


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], 'bandpass', fs=SR, output='sos'), x)


def lp(x, f, order=2):
    return sosfilt(butter(order, f, 'lowpass', fs=SR, output='sos'), x)


def hp(x, f, order=2):
    return sosfilt(butter(order, f, 'highpass', fs=SR, output='sos'), x)


def norm(x, peak=0.9):
    m = np.max(np.abs(x)) + 1e-9
    return x / m * peak


def noise(d):
    return rng.standard_normal(int(d * SR))


# ---------------------------------------------------------------- the effects
def whoosh(d=0.6, lo=300, hi=3000):
    n = int(d * SR)
    x = noise(d)
    # a band that sweeps up then down, swelling to the middle
    out = np.zeros(n)
    k = 8
    for i in range(k):
        a, b = i * n // k, (i + 1) * n // k
        u = (i + 0.5) / k
        f = lo + (hi - lo) * np.sin(np.pi * u)
        seg = bp(x[max(0, a - 2000):b], f * 0.7, min(f * 1.4, SR / 2 - 100))[-(b - a):]
        out[a:b] = seg
    e = np.sin(np.pi * np.linspace(0, 1, n)) ** 2
    return norm(out * e)


def engine(d=3.0, f0=48, rev=None):
    t = t_(d)
    f = f0 * (1 + 0.04 * np.sin(2 * np.pi * 0.7 * t))
    if rev is not None:
        f = f * rev(t / d)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum((1 / h) * np.sign(np.sin(h * ph)) * 0.5 + (1 / h) * np.sin(h * ph) for h in (1, 2, 3, 4))
    x = lp(x, 420) + 0.25 * lp(noise(d), 200)
    x *= 1 + 0.25 * np.sin(2 * np.pi * f / 2 * t)  # the cylinders' throb
    return norm(x * env(len(t), 0.15, 0.25))


def wind(d=2.0, bright=900, gust=0.6):
    t = t_(d)
    x = lp(noise(d), bright)
    m = 0.55 + 0.45 * np.sin(2 * np.pi * gust * t + rng.random() * 6) * np.sin(2 * np.pi * gust * 0.37 * t + 1)
    return norm(x * m * env(len(t), 0.3, 0.5))


def fan(d=3.0):
    t = t_(d)
    hum = 0.5 * np.sin(2 * np.pi * 100 * t) + 0.2 * np.sin(2 * np.pi * 200 * t)
    flutter = bp(noise(d), 200, 1500) * (0.6 + 0.4 * np.sin(2 * np.pi * 22 * t))
    return norm((0.35 * hum + flutter) * env(len(t), 0.2, 0.3))


def clack(n=1, gap=0.07):
    out = np.zeros(int((0.12 + gap * n) * SR))
    for i in range(n):
        x = bp(noise(0.05), 1800, 5200) * np.exp(-t_(0.05) * 90)
        x += 0.5 * np.sin(2 * np.pi * 2300 * t_(0.05)) * np.exp(-t_(0.05) * 120)
        a = int(i * gap * SR)
        out[a:a + len(x)] += x * (1 if i == 0 else 0.6)
    return norm(out)


def clink():
    t = t_(0.6)
    x = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t * dcy) for f, a, dcy in ((2630, 1, 9), (3950, 0.6, 12), (5400, 0.3, 16)))
    return norm(x)


def fly(d=1.0):
    t = t_(d)
    f = 205 + 25 * np.sin(2 * np.pi * 3.1 * t) + 10 * np.sin(2 * np.pi * 7.3 * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sign(np.sin(ph)) * 0.6 + np.sin(2 * ph) * 0.4
    x = bp(x, 180, 4000) * (0.6 + 0.4 * np.sin(2 * np.pi * 1.3 * t) ** 2)
    return norm(x * env(len(t), 0.08, 0.15))


def sizzle(d=1.0):
    t = t_(d)
    x = hp(noise(d), 4000) * (0.7 + 0.3 * np.sin(2 * np.pi * 9 * t))
    return norm(x * env(len(t), 0.3, 0.3))


def pop(f0=900, f1=220, d=0.18):
    t = t_(d)
    f = f0 * (f1 / f0) ** (t / d)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 18)
    return norm(x)


def boing(d=0.5):
    t = t_(d)
    f = 180 + 120 * np.exp(-t * 6) * np.sin(2 * np.pi * 14 * t)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5)
    return norm(x)


def hit(f=55, d=1.2):
    t = t_(d)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t * 3.5) + 0.5 * np.sin(2 * np.pi * f * 1.5 * t) * np.exp(-t * 4)
    x += 0.6 * lp(noise(d), 300) * np.exp(-t * 14)
    return norm(x)


def riser(d=0.5, f0=200, f1=900):
    t = t_(d)
    f = f0 * (f1 / f0) ** (t / d)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * (t / d) ** 1.5 + 0.3 * bp(noise(d), 600, 3000) * (t / d)
    return norm(x * env(len(t), 0.02, 0.05))


def ticks(d=0.7, rate=18):
    out = np.zeros(int(d * SR))
    c = clack(1)
    for i in range(int(d * rate)):
        a = int(i / rate * SR)
        seg = c[: len(out) - a] * (0.5 if i % 2 else 0.8)
        out[a:a + len(seg)] += seg[: len(out) - a]
    return norm(out)


def typewriter(d=1.6):
    out = np.zeros(int(d * SR))
    t = 0.05
    c = clack(1)
    while t < d - 0.2:
        a = int(t * SR)
        out[a:a + len(c)] += c * (0.5 + 0.5 * rng.random())
        t += 0.07 + 0.08 * rng.random()
    return norm(out)


def bell(f=1320, d=1.6):
    t = t_(d)
    x = sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * dc) for m, a, dc in ((1, 1, 2.5), (2.76, 0.4, 4), (5.4, 0.2, 7)))
    return norm(x)


def crickets(d=3.0):
    t = t_(d)
    out = np.zeros(len(t))
    for f, rate, ph in ((4300, 2.4, 0.0), (4700, 1.9, 0.7), (3900, 2.9, 1.9)):
        chirp = (np.sin(2 * np.pi * rate * t + ph) > 0.55).astype(float)
        chirp *= (np.sin(2 * np.pi * 40 * t) > 0).astype(float)
        out += lp(chirp, 80) * np.sin(2 * np.pi * f * t)
    return norm(out * env(len(t), 0.4, 0.6))


def trombone(d=1.0):
    # the sad "wah wah wah waaah", four notes falling
    out = []
    for f, dd in ((233, 0.18), (220, 0.18), (208, 0.18), (196, 0.46)):
        t = t_(dd)
        ff = f * (1 + 0.012 * np.sin(2 * np.pi * 6 * t))
        ph = 2 * np.pi * np.cumsum(ff) / SR
        x = sum((1 / h) * np.sin(h * ph) for h in range(1, 7))
        x = lp(x, 1400) * env(len(t), 0.03, 0.06)
        out.append(x)
    return norm(np.concatenate(out))


def neon(d=1.1):
    t = t_(d)
    x = 0.6 * np.sign(np.sin(2 * np.pi * 120 * t)) + 0.3 * bp(noise(d), 2000, 6000)
    return norm(lp(x, 3000) * env(len(t), 0.05, 0.15))


def creak(d=0.8):
    t = t_(d)
    f = 320 + 90 * np.sin(2 * np.pi * 1.2 * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sign(np.sin(ph)) * (np.sin(2 * np.pi * 30 * t) > 0.2)
    return norm(bp(x, 300, 2500) * env(len(t), 0.1, 0.2))


# ---------------------------------------------------------------- where they go: [effect, start (s), gain dB]
REV_OFF = lambda u: 0.75 + 0.6 * np.clip(u * 1.6, 0, 1)  # noqa: E731  revving away from the yard
EVENTS = [
    (engine(3.9, 52), 0.0, -17),
    (whoosh(0.7, 400, 3500), T(3) - 0.35, -16),  # the sign
    (sizzle(1.0), T(5), -27),  # the sun
    (fly(1.05), T(8), -21),
    (lp(engine(1.95, 46), 300), T(10), -20),  # inside the car
    (clack(1), T(15) + 0.3, -22),  # chalk on the board
    (whoosh(0.5, 300, 1800), T(19) - 0.25, -22),
    (creak(0.8), T(22), -26),  # the windmill
    (wind(1.0, 700), T(22), -25),
    (riser(0.6, 300, 1200), T(24), -24),  # the mercury climbs
    (pop(1200, 600, 0.12), T(24) + 0.55, -23),
    (wind(1.5, 1100, 0.9), T(26) - 0.1, -14),  # the dust storm
    (fan(4.2), T(28), -28),
    (clack(2, 0.06), T(32) + 0.4, -15),  # the tile lands
    (clink(), T(34) + 0.1, -20),
    (clink(), T(34) + 0.32, -24),
    (fan(1.2), T(36), -19),
    (boing(0.45), T(38), -19),  # suddenly
    (whoosh(0.4, 500, 2500), T(38) - 0.05, -22),
    (pop(700, 1400, 0.15), T(41) + 0.35, -24),  # the finger goes up
    (whoosh(0.5, 500, 3000), T(44) - 0.2, -19),  # the Abilene sign
    (neon(1.1), T(46), -27),
    (wind(1.1, 600, 0.4), T(50), -23),  # high over the road
    (lp(engine(1.9, 30), 200), T(52), -26),  # the Buick idling
    (clack(1), T(57) + 0.35, -22),  # the dead AIR knob
    (sizzle(1.6), T(57), -30),
    (pop(500, 900, 0.14), T(63), -25),  # great idea!
    (boing(0.4), T(65) + 0.15, -27),  # the shrug
    (engine(2.2, 44, REV_OFF), T(75), -16),  # off they go
    (ticks(0.7, 20), T(78), -18),  # four hours
    (engine(1.7, 54), T(80), -17),
    (wind(0.7, 1200, 1.2), T(82), -17),  # heat and dust
    (fly(0.8), T(84), -20),
    (engine(1.85, 54), T(86), -18),
    (whoosh(0.8, 300, 2600), T(86) + 0.85, -18),  # passing under the billboard
    (crickets(2.2), T(89) - 0.1, -26),  # evening
    (fan(2.2), T(89), -29),
    (hit(55, 1.3), T(100), -14),  # then the confessions began
    (riser(0.35, 300, 700), T(100) + 0.45, -25),
    (riser(0.35, 330, 770), T(100) + 0.75, -25),
    (riser(0.35, 360, 840), T(100) + 1.05, -25),
    (hit(70, 0.7), T(103), -20),
    (whoosh(0.45, 400, 2200), T(112) - 0.2, -22),
    (hit(45, 1.5), T(120) + 0.4, -18),
    (trombone(1.0), T(133) - 0.95, -20),  # "I thought you were bored": wah wah
    (typewriter(1.55), T(133), -20),
    (bell(1500, 1.4), T(138) - 0.1, -24),  # the carriage bell
    (whoosh(0.5, 600, 3000), T(140) - 0.2, -24),
    (bell(990, 2.0), T(140) + 0.1, -25),
    (engine(1.8, 52), T(142), -18),
    (whoosh(0.6, 400, 3200), T(142) + 0.5, -19),
    (fly(0.85), T(148), -21),
    (crickets(2.4), T(149), -25),
    (wind(2.3, 600, 0.3), T(149), -27),
]


def main():
    os.makedirs(os.path.join(PUB, 'sfx'), exist_ok=True)
    sr, v = wavfile.read(os.path.join(PUB, 'voice.wav'))
    v = v.astype(np.float64)
    if v.ndim > 1:
        v = v.mean(axis=1)
    v /= 32768.0 if np.max(np.abs(v)) > 2 else 1.0
    if sr != SR:
        v = resample_poly(v, SR, sr)
    n = len(v)
    # the voice at -1 dBFS peak (light compression first: a soft knee on the peaks)
    v = np.tanh(v / (np.max(np.abs(v)) + 1e-9) * 1.4) / np.tanh(1.4)
    fx = np.zeros(n)
    for i, (x, at, db) in enumerate(EVENTS):
        a = int(max(0, at) * SR)
        if a >= n:
            continue
        seg = x[: n - a] * 10 ** (db / 20)
        fx[a:a + len(seg)] += seg
        wavfile.write(os.path.join(PUB, 'sfx', f'{i:02d}.wav'), SR, (x * 0.9 * 32767).astype(np.int16))
    # the effects step aside a little while words are spoken (2 dB), so the voice always leads
    duck = np.ones(n)
    for w in WORDS:
        a, b = int(w['s'] * SR), int(w['e'] * SR)
        duck[a:b] = 10 ** (-2 / 20)
    duck = lp(duck, 8, 1)
    mix = 0.89 * v + fx * duck
    mix = np.tanh(mix * 1.05) * 0.95
    out = np.stack([mix, mix], axis=1)
    wavfile.write(os.path.join(PUB, 'mix.wav'), SR, (out * 32767).astype(np.int16))
    print(f'{len(EVENTS)} effects, mix {n / SR:.2f} s -> public/abilene/mix.wav')


if __name__ == '__main__':
    main()
