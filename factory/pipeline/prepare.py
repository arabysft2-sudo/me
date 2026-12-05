"""Turn an inbox job into what the renderer draws.

    python3 factory/pipeline/prepare.py --job wing-test [--install]

Reads factory/inbox/<job>/: voice.wav|voice.mp3, timestamps.txt, optional notes.txt, optional shotlist.override.json.
Shot list source, in order: the override file; the LLM API (LLM_API_KEY set); the local model (llama.cpp server at
LOCAL_LLM_URL, started by the workflow); last resort a plain deterministic list (flagged loudly in the report).
Every source goes through enforce.py (the rules). Writes build/<job>/: job.json, mix.wav, SHOTLIST.json, SHOTLIST.md,
prepare.json. --install also copies job.json to renderer/src/job.json and mix.wav to renderer/public/job/mix.wav.
"""
import argparse
import os
import shutil
import subprocess
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import FACTORY, RENDERER, audio_duration, caption_words, frame_count, load_json, parse_timestamps, save_json  # noqa: E402
from enforce import enforce, stats  # noqa: E402
import sfx  # noqa: E402


def find_voice(d):
    for name in ('voice.wav', 'voice.mp3', 'voice.m4a', 'voice.ogg', 'voice.flac'):
        p = os.path.join(d, name)
        if os.path.exists(p):
            return p
    for f in sorted(os.listdir(d)):
        if f.lower().endswith(('.wav', '.mp3', '.m4a', '.ogg', '.flac')):
            return os.path.join(d, f)
    raise SystemExit(f'no voice file in {d} (expected voice.wav or voice.mp3)')


def find_timestamps(d):
    for name in ('timestamps.txt', 'words.txt', 'transcript.txt'):
        p = os.path.join(d, name)
        if os.path.exists(p):
            return p
    for f in sorted(os.listdir(d)):
        if f.lower().endswith('.txt') and f != 'notes.txt':
            return os.path.join(d, f)
    raise SystemExit(f'no timestamps.txt in {d}')


def heuristic(words, duration):
    """No model at all: one shot per ~5 words with a rotating camera on one generic narrator. Flagged in the report."""
    cams = ['dolly_push_in', 'macro_insert', 'ecu_face', 'wide_establish', 'low_tilt_up', 'medium', 'crane_up', 'orbit_reveal']
    sets = ['workshop', 'street', 'office', 'outdoors']
    shots = []
    i = 0
    k = 0
    while i < len(words):
        j = min(len(words) - 1, i + 4)
        shots.append({'from_word': i, 'to_word': j, 'camera': cams[k % len(cams)], 'set': sets[(k // 6) % len(sets)],
                      'focus': 'char:hero', 'characters': [{'id': 'hero', 'slot': 'center', 'expression': ['determined', 'shock', 'smug', 'worried'][k % 4], 'pose': ['point', 'down', 'cross', 'shrug'][k % 4], 'talk': True}],
                      'props': [{'type': ['crate', 'gear', 'clock', 'moneybag'][k % 4], 'slot': 'right'}], 'transition': 'cut'})
        i = j + 1
        k += 1
    return {'title': '', 'cast': [{'id': 'hero', 'body': '#2f6fd8', 'hat': 'cap', 'hat_color': '#ff8a1a'}], 'shots': shots}


def shotlist_md(job, st, src):
    rows = ['| # | from | to | len | words | camera | set | on screen | sign / counter | SFX | transition |', '|---|---|---|---|---|---|---|---|---|---|---|']
    for i, s in enumerate(job['shots']):
        who = ', '.join(f"{c['id']} ({c['expression']}, {c['pose']})" for c in s['characters'])
        props = ', '.join(p['type'] + (f" «{p['label']}»" if p.get('label') else '') + (f" [{p['action']}]" if p.get('action', 'none') != 'none' else '') for p in s['props'])
        on = '; '.join(x for x in (who, props, ' '.join(s['fx'])) if x) or '—'
        sign = ' / '.join(x for x in ((s['sign'] or {}).get('text', ''), s.get('number') or '') if x).replace('\n', ' ') or '—'
        sf = ', '.join(c['tag'] for c in s['sfx']) or '—'
        rows.append(f"| {i + 1} | {s['start']:.2f} | {s['end']:.2f} | {s['end'] - s['start']:.2f} | {s.get('text', '')} | {s['camera']} | {s['set']}/{s.get('time', 'day')} | {on} | {sign} | {sf} | {s['transition']} |")
    head = f"# {job['id']} — shot list\n\nSource: **{src}** · {job['duration']:.2f} s · {job['frames']} frames @30 fps\n\n"
    head += f"Shots {st['shots']} · {st['per_min']}/min · mean {st['mean']} s · under 2 s {st['under_2s_pct']}% · max {st['max']} s · hard cuts {st['hard_cut_pct']}% · first 3 s: {st['first_3s_shots']} shots · last shot {st['last_shot']} s\n\n"
    return head + '\n'.join(rows) + '\n'


def get_shotlist(job_dir, words, duration, notes, override=None, log=print, use_override=True):
    """-> (raw shot list, source label, attempts info)"""
    ov = override or os.path.join(job_dir, 'shotlist.override.json')
    if (override or use_override) and os.path.exists(ov):
        return load_json(ov), 'override (shotlist.override.json)', {}
    import llm  # noqa: E402
    if os.environ.get('LLM_API_KEY'):
        cfg = llm.api_config()
        try:
            raw, info = llm.make_shotlist(words, duration, notes, cfg, log=log)
            return raw, f"LLM API ({cfg['model']})", info
        except Exception as e:  # noqa: BLE001
            log(f'LLM API failed: {e}')
            if not os.environ.get('LOCAL_LLM_URL'):
                return heuristic(words, duration), f'HEURISTIC FALLBACK (API failed: {e})', {}
    if os.environ.get('LOCAL_LLM_URL'):
        cfg = llm.local_config()
        try:
            raw, info = llm.make_shotlist(words, duration, notes, cfg, log=log)
            return raw, f"local model ({cfg['model']}, llama.cpp)", info
        except Exception as e:  # noqa: BLE001
            log(f'local model failed: {e}')
            return heuristic(words, duration), f'HEURISTIC FALLBACK (local model failed: {e})', {}
    return heuristic(words, duration), 'HEURISTIC FALLBACK (no LLM_API_KEY and no local model)', {}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--job', required=True)
    ap.add_argument('--inbox', default=os.path.join(FACTORY, 'inbox'))
    ap.add_argument('--out', default=None)
    ap.add_argument('--shotlist', default=None, help='use this shot list JSON instead of the model')
    ap.add_argument('--install', action='store_true')
    ap.add_argument('--no-override', action='store_true', help='ignore shotlist.override.json (test the model path)')
    a = ap.parse_args()
    t0 = time.time()
    job_dir = os.path.join(a.inbox, a.job)
    if not os.path.isdir(job_dir):
        raise SystemExit(f'no job folder {job_dir}')
    out = a.out or os.path.join(FACTORY, 'build', a.job)
    os.makedirs(out, exist_ok=True)
    voice = find_voice(job_dir)
    wav = os.path.join(out, 'voice.wav')
    if voice.lower().endswith('.wav'):
        shutil.copyfile(voice, wav)
    else:  # decode only (no edit): mp3 -> wav at its own rate
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', voice, '-c:a', 'pcm_s16le', wav], check=True)
    duration = round(audio_duration(wav), 3)
    frames = frame_count(duration)
    with open(find_timestamps(job_dir), encoding='utf-8') as f:
        words = parse_timestamps(f.read())
    if not words:
        raise SystemExit('timestamps file has no `[mm:ss.xx --> mm:ss.xx] word` lines')
    notes = ''
    if os.path.exists(os.path.join(job_dir, 'notes.txt')):
        notes = open(os.path.join(job_dir, 'notes.txt'), encoding='utf-8').read().strip()
    title = notes.splitlines()[0].split('—')[0].strip() if notes else ''
    msgs = []

    def log(m):
        print(m, flush=True)
        msgs.append(str(m))

    raw, src, info = get_shotlist(job_dir, words, duration, notes, a.shotlist, log, not a.no_override)
    shots, cast, fixes = enforce(raw, words, duration, title=title)
    st = stats(shots, duration)
    job = {'version': 1, 'id': a.job, 'title': raw.get('title') or title, 'duration': duration, 'frames': frames,
           'words': caption_words(words), 'cast': cast, 'shots': shots}
    save_json(os.path.join(out, 'job.json'), job)
    save_json(os.path.join(out, 'SHOTLIST.json'), {'source': src, 'stats': st, 'cast': cast, 'shots': shots})
    with open(os.path.join(out, 'SHOTLIST.md'), 'w', encoding='utf-8') as f:
        f.write(shotlist_md(job, st, src))
    n = sfx.mix(wav, words, shots, os.path.join(out, 'mix.wav'))
    save_json(os.path.join(out, 'prepare.json'), {'job': a.job, 'source': src, 'duration': duration, 'frames': frames, 'words': len(words),
                                                 'stats': st, 'fixes': fixes, 'llm': info, 'sfx_placed': n, 'log': msgs,
                                                 'seconds': round(time.time() - t0, 1)})
    if a.install:
        save_json(os.path.join(RENDERER, 'src', 'job.json'), job)
        os.makedirs(os.path.join(RENDERER, 'public', 'job'), exist_ok=True)
        shutil.copyfile(os.path.join(out, 'mix.wav'), os.path.join(RENDERER, 'public', 'job', 'mix.wav'))
    print(f'{a.job}: {src}; {st["shots"]} shots ({st["per_min"]}/min), {frames} frames, {len(fixes)} rule fixes, {n} sfx')


if __name__ == '__main__':
    main()
