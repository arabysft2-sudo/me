"""Shared helpers: paths, the vocabulary, word timestamps, caption words (numbers as digits), audio duration."""
import json
import math
import os
import re
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
FACTORY = os.path.dirname(HERE)
REPO = os.path.dirname(FACTORY)
RENDERER = os.path.join(FACTORY, 'renderer')
VOCAB_PATH = os.path.join(RENDERER, 'src', 'factory', 'vocab.json')
BIBLE_PATH = os.path.join(FACTORY, 'BIBLE.md')
BIBLE_COMPACT_PATH = os.path.join(FACTORY, 'BIBLE_COMPACT.md')
DSL_PATH = os.path.join(FACTORY, 'DSL.md')
FPS = 30


def vocab():
    with open(VOCAB_PATH, encoding='utf-8') as f:
        return json.load(f)


TS_RE = re.compile(r'^\s*\[(\d+):(\d+(?:\.\d+)?)\s*-->\s*(\d+):(\d+(?:\.\d+)?)\]\s*(.*?)\s*$')
PUNCT = '.,!?;:،؟…"“”'


def parse_timestamps(text):
    """`[00:00.00 --> 00:00.21] كلمة` one per line -> [{w, s, e, p}] (p = trailing punctuation, stripped from w)."""
    words = []
    for line in text.splitlines():
        m = TS_RE.match(line)
        if not m:
            continue
        s = int(m.group(1)) * 60 + float(m.group(2))
        e = int(m.group(3)) * 60 + float(m.group(4))
        raw = m.group(5).strip()
        if not raw:
            continue
        w = raw.rstrip(PUNCT)
        p = raw[len(w):]
        if not w:
            continue
        words.append({'w': w, 's': round(s, 3), 'e': round(max(e, s + 0.01), 3), 'p': p})
    words.sort(key=lambda x: x['s'])
    return words


AR_DIGITS = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')
SCALE = {'ألف': 1000, 'الف': 1000, 'آلاف': 1000, 'الاف': 1000, 'مليون': 1000000, 'ملايين': 1000000, 'مليار': 1000000000}


def fmt_num(n):
    return f'{n:,}'


def caption_words(words):
    """The captions' words: digits as digits (channel rule). '40 ألف' -> '40,000' over both words; 'بمليون' -> '1,000,000';
    Arabic-Indic digits -> 0-9. Spoken number words other than these are left as said (too ambiguous to convert)."""
    out = []
    i = 0
    while i < len(words):
        w = dict(words[i])
        t = w['w'].translate(AR_DIGITS)
        w['w'] = t
        nxt = words[i + 1] if i + 1 < len(words) else None
        num = re.fullmatch(r'\d+(?:[.,]\d+)?', t)
        if num and nxt and nxt['w'] in SCALE:
            v = float(t.replace(',', '')) * SCALE[nxt['w']]
            w['w'] = fmt_num(int(v))
            w['e'] = nxt['e']
            w['p'] = nxt['p']
            out.append(w)
            i += 2
            continue
        m = re.fullmatch(r'([وبل]?)(مليون|مليار|ألف)', t)
        if m:
            w['w'] = fmt_num(SCALE[m.group(2)])
        elif num and len(t.replace(',', '')) > 3 and ',' not in t:
            w['w'] = fmt_num(int(float(t)))
        out.append(w)
        i += 1
    return out


def audio_duration(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', path], capture_output=True, text=True, check=True)
    return float(r.stdout.strip())


def frame_count(duration):
    return int(math.floor(duration * FPS + 1e-6))


def load_json(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def save_json(path, obj):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
