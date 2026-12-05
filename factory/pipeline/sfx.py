"""The factory's sound effects: synthesised (no samples, no licences), laid lightly under the voice.

Channel rule: voice only, no music. The voice is left untouched (its samples are copied as they are); effects are
added under it at -18..-27 dB, ducked 3 dB while a word is spoken, and they give way if the sum would clip.
Each shot's `sfx` tags are cued at the shot's start (+ `at`). Generators reused from wing-v2's wing2_sfx.py.

mix(voice_path, words, shots, out_path) -> number of effects placed.
"""
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, resample_poly

SR = 24000
rng = np.random.default_rng(4000)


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




# ---------------------------------------------------------------- more of the library
def impact(d=0.8):
    return hit(70, d)


def cash():
    out = np.concatenate([clack(2, 0.05), np.zeros(int(0.05 * SR))])
    b = bell(2900, 0.7)
    x = np.zeros(max(len(out), int(0.1 * SR) + len(b)))
    x[: len(out)] += out
    x[int(0.1 * SR): int(0.1 * SR) + len(b)] += 0.8 * b
    return norm(x)


def alarm(d=1.2):
    t = t_(d)
    f = np.where((t * 4) % 1 < 0.5, 880, 660)
    return norm(np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.6 * env(len(t), 0.02, 0.1))


def splash(d=0.9):
    t = t_(d)
    x = bp(noise(d), 400, 6000) * np.exp(-t * 5) + 0.4 * lp(noise(d), 300) * np.exp(-t * 8)
    return norm(x)


def footsteps(d=1.2, rate=3.2):
    out = np.zeros(int(d * SR))
    for i in range(int(d * rate)):
        x = thud(0.15) * (0.6 + 0.4 * (i % 2))
        a = int(i / rate * SR)
        seg = x[: len(out) - a]
        out[a:a + len(seg)] += seg
    return norm(out)


def gasp(d=0.5):
    t = t_(d)
    x = bp(noise(d), 900, 3500) * np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2
    return norm(x)


def explosion(d=1.8):
    t = t_(d)
    x = lp(noise(d), 600) * np.exp(-t * 2.2) + np.sin(2 * np.pi * 45 * t) * np.exp(-t * 3)
    return norm(x)


def hammer_hits(n=3, gap=0.28):
    out = np.zeros(int((gap * n + 0.3) * SR))
    for i in range(n):
        x = 0.7 * clink() + 0.5 * thud(0.3)[: len(clink())] if len(thud(0.3)) >= len(clink()) else clink()
        a = int(i * gap * SR)
        seg = x[: len(out) - a]
        out[a:a + len(seg)] += seg
    return norm(out)


def glass(d=0.9):
    t = t_(d)
    x = hp(noise(d), 3000) * np.exp(-t * 9)
    x += 0.4 * sum(np.sin(2 * np.pi * f * t) * np.exp(-t * k) for f, k in ((3100, 7), (4600, 9), (6200, 12)))
    return norm(x)


def door(d=0.9):
    c = creak(0.6)
    th = thud(0.3)
    x = np.zeros(int(d * SR))
    x[: len(c)] += c
    a = int(0.55 * SR)
    x[a:a + len(th)] += th[: len(x) - a]
    return norm(x)


def applause(d=2.0):
    out = np.zeros(int(d * SR))
    for i in range(int(d * 60)):
        a = int(rng.random() * (d - 0.05) * SR)
        c = bp(noise(0.03), 800, 5000) * np.exp(-t_(0.03) * 120)
        out[a:a + len(c)] += c * (0.5 + 0.5 * rng.random())
    return norm(out * env(len(out), 0.2, 0.5))


def heartbeat(d=1.6):
    out = np.zeros(int(d * SR))
    for k in range(int(d / 0.8) + 1):
        for off, g in ((0, 1.0), (0.18, 0.7)):
            a = int((k * 0.8 + off) * SR)
            x = hit(50, 0.25) * g
            seg = x[: max(0, len(out) - a)]
            out[a:a + len(seg)] += seg
    return norm(out)


def ambience(kind, d=3.0):
    if kind == 'street':
        return norm(0.7 * lp(noise(d), 700) + 0.2 * engine(d, 60)) * env(int(d * SR), 0.5, 0.8)
    if kind == 'sea':
        t = t_(d)
        return norm(lp(noise(d), 900) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.25 * t) ** 2)) * env(len(t), 0.5, 0.8)
    if kind == 'workshop':
        x = 0.5 * lp(noise(d), 400)
        h = hammer_hits(2, 0.6)
        x[int(0.8 * SR): int(0.8 * SR) + len(h)] += 0.4 * h[: len(x) - int(0.8 * SR)]
        return norm(x) * env(len(x), 0.4, 0.6)
    if kind == 'office':
        x = 0.4 * lp(noise(d), 500)
        ty = typewriter(min(1.6, d - 0.4))
        x[int(0.3 * SR): int(0.3 * SR) + len(ty)] += 0.5 * ty
        return norm(x) * env(len(x), 0.4, 0.6)
    return norm(0.6 * wind(d, 700, 0.3) + 0.3 * crickets(d) * 0) * env(int(d * SR), 0.5, 0.8)


# tag -> (generator, level in dB). Levels sit well under the voice.
GEN = {
    'whoosh': (lambda: whoosh(0.5, 400, 3000), -24),
    'impact': (impact, -18),
    'thud': (thud, -18),
    'click': (lambda: clack(1), -24),
    'ding': (lambda: bell(2600, 0.8), -26),
    'bell': (bell, -24),
    'drill': (lambda: drill(0.9), -20),
    'laugh': (lambda: laugh(1.6, 160, 6.5, 3), -20),
    'crowd_laugh': (lambda: crowd_laugh(1.9), -20),
    'wind': (lambda: wind(2.5, 1100, 0.7), -21),
    'snap': (lambda: snap(1.3), -14),
    'steam': (lambda: steam(1.8), -21),
    'cash': (cash, -22),
    'pop': (lambda: pop(1200, 500, 0.15), -24),
    'rip': (lambda: rip(0.45), -19),
    'crunch': (lambda: crunch(0.6), -21),
    'engine': (lambda: engine(2.5), -22),
    'creak': (lambda: creak(0.9), -24),
    'alarm': (alarm, -25),
    'typing': (lambda: typewriter(1.4), -24),
    'ticks': (lambda: ticks(0.8, 16), -25),
    'boing': (boing, -22),
    'riser': (lambda: riser(0.4, 300, 1200), -26),
    'sizzle': (lambda: sizzle(1.0), -22),
    'splash': (splash, -20),
    'footsteps': (footsteps, -23),
    'gasp': (gasp, -24),
    'trombone': (trombone, -22),
    'crickets': (lambda: crickets(2.5), -27),
    'explosion': (explosion, -15),
    'hammer': (hammer_hits, -21),
    'glass': (glass, -19),
    'door': (door, -21),
    'applause': (applause, -22),
    'heartbeat': (heartbeat, -21),
    'ambience_street': (lambda: ambience('street'), -30),
    'ambience_workshop': (lambda: ambience('workshop'), -30),
    'ambience_office': (lambda: ambience('office'), -30),
    'ambience_sea': (lambda: ambience('sea'), -29),
    'ambience_outdoors': (lambda: ambience('outdoors'), -30),
}


def read_voice(path):
    sr, v = wavfile.read(path)
    dt = v.dtype
    v = v.astype(np.float64)
    if v.ndim > 1:
        v = v.mean(axis=1)
    if np.issubdtype(dt, np.integer):
        v /= float(np.iinfo(dt).max) + 1
    return sr, v


def mix(voice_path, words, shots, out_path):
    """voice untouched + effects under it -> stereo 16-bit wav at the voice's own rate (resampled effects if needed)."""
    sr, v = read_voice(voice_path)
    n = len(v)
    fx = np.zeros(int(n * SR / sr) + 1)
    placed = 0
    cache = {}
    for sh in shots:
        for cue in sh.get('sfx', []):
            tag = cue['tag'] if isinstance(cue, dict) else cue
            at = cue.get('at', 0) if isinstance(cue, dict) else 0
            if tag not in GEN:
                continue
            if tag not in cache:
                cache[tag] = GEN[tag][0]()
            x = cache[tag] * 10 ** (GEN[tag][1] / 20)
            a = int(max(0.0, sh['start'] + at - (0.15 if tag == 'whoosh' else 0)) * SR)
            if a >= len(fx):
                continue
            seg = x[: len(fx) - a]
            fx[a:a + len(seg)] += seg
            placed += 1
    duck = np.ones(len(fx))
    for w in words:
        duck[int(w['s'] * SR): int(w['e'] * SR)] = 10 ** (-3 / 20)
    fx *= lp(duck, 8, 1)
    if sr != SR:
        fx = resample_poly(fx, sr, SR)
    fx = np.pad(fx, (0, max(0, n - len(fx))))[:n]
    room = np.maximum(0.99 - np.abs(v), 0)
    over = np.abs(fx) > room
    fx[over] = np.sign(fx[over]) * room[over]
    m = v + fx
    out = np.stack([m, m], axis=1)
    wavfile.write(out_path, sr, (np.clip(out, -1, 1) * 32767).astype(np.int16))
    return placed
