"""Wing v2: sound effects, synthesised here (no samples, no licences), laid under Araby's voice.

python3 scripts/wing2_sfx.py  ->  public/wing2/mix.wav (voice + effects, 24 kHz stereo)

Channel rule: voice only, no music; light SFX under the voice. The voice itself is left untouched (no compression,
no edit): its samples are copied as they are (at its own 24 kHz) and the effects are added under it, ducked 3 dB
while a word is spoken. Each event sits on a word of words.json, so the timing follows the narration.
"""
import json
import os
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, resample_poly

SR = 24000  # the voice's own rate: the voice samples go in untouched
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PUB = os.path.join(ROOT, 'public', 'wing2')
WORDS = json.load(open(os.path.join(ROOT, 'src', 'films', 'wing2', 'words.json')))
rng = np.random.default_rng(4000)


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



# ---------------------------------------------------------------- this film's own
def drill(d=0.9, f0=420):
    t = t_(d)
    f = f0 * (1 + 0.12 * np.clip(t * 6, 0, 1)) * (1 + 0.02 * np.sin(2 * np.pi * 9 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sign(np.sin(ph)) * 0.5 + 0.5 * np.sin(2 * ph) + 0.4 * bp(noise(d), 2500, 7000) * (t > 0.15)
    return norm(bp(x, 200, 8000) * env(len(t), 0.03, 0.12))


def laugh(d=1.4, f0=230, rate=7.5, seed=0):
    # "ha-ha-ha": voiced bursts with a falling pitch
    r = np.random.default_rng(seed)
    t = t_(d)
    f = f0 * (1.15 - 0.3 * t / d) * (1 + 0.03 * np.sin(2 * np.pi * 5 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    v = sum((1 / h) * np.sin(h * ph) for h in range(1, 9))
    v = bp(v, 300, 3000) + 0.3 * bp(r.standard_normal(len(t)), 800, 4000)
    gate = np.clip(np.sin(2 * np.pi * rate * t), 0, 1) ** 1.5
    return norm(v * gate * env(len(t), 0.02, 0.3))


def crowd_laugh(d=1.8):
    n = int(d * SR)
    x = np.zeros(n)
    for i in range(3):
        y = np.pad(laugh(d - 0.1 * i, 180 + 60 * i, 6 + 1.3 * i, i), (int(0.05 * i * SR), 0))[:n]
        x[: len(y)] += y
    return norm(x)


def snap(d=1.2):
    t = t_(d)
    x = bp(noise(d), 1500, 9000) * np.exp(-t * 30) * 1.2
    x += np.sin(2 * np.pi * 70 * t) * np.exp(-t * 5) + 0.6 * lp(noise(d), 400) * np.exp(-t * 8)
    # a metal ring after the break
    x += 0.25 * sum(np.sin(2 * np.pi * f * t) * np.exp(-t * k) for f, k in ((1730, 6), (2410, 8), (3310, 10)))
    return norm(x)


def steam(d=1.8):
    t = t_(d)
    x = hp(noise(d), 3000) * (0.6 + 0.4 * np.sin(2 * np.pi * 3 * t) ** 2)
    return norm(x * env(len(t), 0.05, 0.4))


def thud(d=0.4):
    t = t_(d)
    x = np.sin(2 * np.pi * 90 * t) * np.exp(-t * 18) + 0.6 * lp(noise(d), 1200) * np.exp(-t * 40)
    return norm(x)


def rip(d=0.45):
    t = t_(d)
    x = bp(noise(d), 1200, 7000) * (0.5 + 0.5 * (np.sin(2 * np.pi * 60 * t) > 0)) * env(len(t), 0.01, 0.1)
    return norm(x)


def crunch(d=0.6):
    out = np.zeros(int(d * SR))
    for i in range(14):
        a = int(rng.random() * (d - 0.08) * SR)
        c = bp(noise(0.05), 2000, 8000) * np.exp(-t_(0.05) * 80)
        out[a:a + len(c)] += c * rng.random()
    return norm(out)


EVENTS = [
    (whoosh(0.5, 500, 3000), T(3) - 0.25, -24),
    (clink(), T(5) + 0.15, -24),
    (drill(0.95), T(7) + 0.05, -19),
    (ticks(1.0, 14), T(15) + 0.1, -26),
    (thud(), T(26) + 0.05, -16),
    (laugh(1.7, 150, 6.5, 3), T(29) - 0.1, -20),
    (rip(), T(39), -19),
    (drill(0.6), T(53) - 0.2, -20),
    (drill(0.6), T(54) + 0.05, -20),
    (crowd_laugh(1.9), T(56) + 0.2, -19),
    (whoosh(0.45, 300, 2000), T(63) - 0.1, -21),
    (sizzle(1.0), T(66), -22),
    (bell(2600, 0.8), T(73) + 0.1, -27),
    (fan(1.3), T(79) + 0.1, -24),
    (wind(3.2, 900, 0.5), T(82), -20),
    (wind(5.0, 1400, 0.9), T(85), -19),
    (creak(1.0), T(93), -24),
    (wind(3.0, 1100, 0.7), T(92) + 0.6, -23),
    (ticks(0.6, 22), T(97) + 0.1, -22),
    (snap(1.4), T(103) - 0.02, -13),
    (riser(0.35, 300, 1200), T(107) - 0.2, -26),
    (steam(2.0), T(108), -20),
    (rip(0.42), T(128) + 0.02, -18),
    (crunch(0.6), T(128) + 0.42, -21),
    (pop(1200, 500, 0.15), T(131) + 0.3, -26),
]


def main():
    sr, v = wavfile.read(os.path.join(PUB, 'voice.wav'))
    v = v.astype(np.float64)
    if v.ndim > 1:
        v = v.mean(axis=1)
    if np.issubdtype(np.asarray(wavfile.read(os.path.join(PUB, 'voice.wav'))[1]).dtype, np.integer):
        v /= 32768.0
    if sr != SR:
        v = resample_poly(v, SR, sr)
    n = len(v)
    fx = np.zeros(n)
    for x, at, db in EVENTS:
        a = int(max(0, at) * SR)
        if a >= n:
            continue
        seg = x[: n - a] * 10 ** (db / 20)
        fx[a:a + len(seg)] += seg
    duck = np.ones(n)
    for w in WORDS:
        a, b = int(w['s'] * SR), int(w['e'] * SR)
        duck[a:b] = 10 ** (-3 / 20)
    duck = lp(duck, 8, 1)
    fx *= duck
    # the voice is left as it is; only the effects give way if the sum would clip
    room = 0.99 - np.abs(v)
    over = np.abs(fx) > np.maximum(room, 0)
    fx[over] = np.sign(fx[over]) * np.maximum(room[over], 0)
    mix = v + fx
    out = np.stack([mix, mix], axis=1)
    wavfile.write(os.path.join(PUB, 'mix.wav'), SR, (np.clip(out, -1, 1) * 32767).astype(np.int16))
    print(f'{len(EVENTS)} effects, voice peak {np.max(np.abs(v)):.3f}, mix {n / SR:.3f} s -> public/wing2/mix.wav')


if __name__ == '__main__':
    main()
