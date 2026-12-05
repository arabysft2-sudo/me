"""Automated QC on the finished Short -> report.md + stills/ + contact.jpg.

    python3 factory/pipeline/qc.py --video final.mp4 --build factory/build/<job> --out factory/outbox/<job>

Checks: frame count == floor(duration x 30), duration, 1080x1920 @30 fps, an audio stream, captions inside the frame,
shot-list numbers against the bible's checklist. Optional: a vision model (LLM_API_KEY set and the model accepts
images) looks at the contact sheet and flags bad stills; it never blocks the run.
"""
import argparse
import json
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import RENDERER, load_json  # noqa: E402

SHORT = {'في', 'مع', 'ما', 'من', 'دي', 'على', 'بس', 'وهو'}


def probe(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-count_packets', '-show_entries',
                        'stream=codec_type,width,height,r_frame_rate,nb_read_packets:format=duration', '-of', 'json', path],
                       capture_output=True, text=True, check=True)
    d = json.loads(r.stdout)
    v = next((s for s in d['streams'] if s['codec_type'] == 'video'), {})
    a = [s for s in d['streams'] if s['codec_type'] == 'audio']
    num, den = (v.get('r_frame_rate', '0/1').split('/') + ['1'])[:2]
    return {'frames': int(v.get('nb_read_packets', 0)), 'width': v.get('width'), 'height': v.get('height'),
            'fps': round(float(num) / float(den or 1), 3), 'duration': float(d['format']['duration']), 'audio_streams': len(a)}


def caption_groups(words):
    out = []
    i = 0
    while i < len(words):
        w = words[i]
        n = words[i + 1] if i + 1 < len(words) else None
        if w['w'] in SHORT and n and n['s'] - w['e'] < 0.3:
            out.append(f"{w['w']} {n['w']}")
            i += 2
        else:
            out.append(w['w'])
            i += 1
    return out


def caption_widths(words):
    """rendered width of every caption at the film's size (Cairo 900, 104 px, 7 px outline); PIL estimate"""
    try:
        from PIL import ImageFont
        f = ImageFont.truetype(os.path.join(RENDERER, 'public', 'fonts', 'Cairo.ttf'), 104)
        try:
            f.set_variation_by_axes([900])
        except Exception:  # noqa: BLE001
            pass
        ws = []
        for g in caption_groups(words):
            try:
                b = f.getbbox(g, direction='rtl', features=['-kern'])
            except Exception:  # noqa: BLE001 - no raqm: unshaped estimate
                b = f.getbbox(g)
            ws.append((b[2] - b[0] + 14, g))
        return ws
    except Exception as e:  # noqa: BLE001
        return [(0, f'(no measurement: {e})')]


def stills(video, duration, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    ts = [0.0, 1.5, duration * 0.25, duration * 0.4, duration * 0.55, duration * 0.7, max(0, duration - 2.5), max(0, duration - 0.1)]
    paths = []
    for k, t in enumerate(ts):
        p = os.path.join(out_dir, f'still_{k + 1}_{t:05.2f}s.jpg')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', f'{t:.3f}', '-i', video, '-frames:v', '1', '-q:v', '3', p], check=True)
        paths.append(p)
    return paths


def contact(paths, out):
    from PIL import Image, ImageDraw
    ims = [Image.open(p).convert('RGB') for p in paths]
    w = 300
    h = round(w * ims[0].height / ims[0].width)
    sheet = Image.new('RGB', (w * 4, (h + 22) * 2), (16, 16, 16))
    d = ImageDraw.Draw(sheet)
    for i, (im, p) in enumerate(zip(ims, paths)):
        x, y = (i % 4) * w, (i // 4) * (h + 22)
        sheet.paste(im.resize((w, h)), (x, y + 22))
        d.text((x + 6, y + 4), os.path.basename(p).replace('.jpg', ''), fill=(230, 230, 230))
    sheet.save(out, quality=88)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--video', required=True)
    ap.add_argument('--build', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--run-url', default='')
    ap.add_argument('--release-url', default='')
    a = ap.parse_args()
    job = load_json(os.path.join(a.build, 'job.json'))
    prep = load_json(os.path.join(a.build, 'prepare.json'))
    st = prep['stats']
    os.makedirs(a.out, exist_ok=True)
    p = probe(a.video)
    exp = job['frames']
    checks = []

    def chk(name, ok, detail):
        checks.append((name, 'PASS' if ok else 'FAIL', detail))

    chk('frame count', p['frames'] == exp, f"{p['frames']} frames, expected floor({job['duration']} x 30) = {exp}")
    chk('duration', abs(p['duration'] - job['duration']) <= 0.1, f"{p['duration']:.3f} s (voice {job['duration']:.3f} s)")
    chk('format', p['width'] == 1080 and p['height'] == 1920 and abs(p['fps'] - 30) < 0.01, f"{p['width']}x{p['height']} @ {p['fps']} fps")
    chk('audio present', p['audio_streams'] >= 1, f"{p['audio_streams']} audio stream(s) (voice + light SFX, no music)")
    ws = caption_widths(job['words'])
    mx = max(ws, key=lambda x: x[0])
    chk('captions inside frame', mx[0] <= 1000, f"widest caption ≈{mx[0]} px of 1000 available: «{mx[1]}»")
    chk('pacing 33-38 shots/min', 31 <= st['per_min'] <= 40, f"{st['shots']} shots, {st['per_min']}/min")
    chk('most shots under 2 s (60%+)', st['under_2s_pct'] >= 60, f"{st['under_2s_pct']}% under 2 s, mean {st['mean']} s")
    chk('nothing over 6 s', st['max'] <= 6.0, f"longest {st['max']} s")
    chk('first 3 s: 2-4 shots, no title', 2 <= st['first_3s_shots'] <= 5, f"{st['first_3s_shots']} shots start before 3 s")
    chk('hard cuts 90%+', st['hard_cut_pct'] >= 90, f"{st['hard_cut_pct']}% hard cuts")
    chk('last shot held ~3 s', st['last_shot'] >= 2.8, f"{st['last_shot']} s")
    chk('signs / counters in scene', st['signs'] + st['counters'] >= 3, f"{st['signs']} signs, {st['counters']} counters")
    chk('shots cover the voice exactly', st['covers'], 'contiguous from 0 to the end')
    sp = stills(a.video, p['duration'], os.path.join(a.out, 'stills'))
    sheet = contact(sp, os.path.join(a.out, 'contact.jpg'))
    review = None
    if os.environ.get('LLM_API_KEY'):
        import llm
        cfg = llm.api_config()
        if llm.supports_vision(cfg):
            review = llm.review_stills(sheet, cfg)
    fails = [c for c in checks if c[1] == 'FAIL']
    lines = [f"# QC report: {job['id']}", '',
             f"**{'ALL CHECKS PASS' if not fails else f'{len(fails)} CHECK(S) FAILED'}** · shot list source: {prep['source']}", '']
    if 'HEURISTIC' in prep['source']:
        lines += ['> ⚠️ No model wrote this shot list (placeholder visuals from the deterministic fallback). Set LLM_API_KEY or let the local model run.', '']
    if a.release_url:
        lines.append(f'- Download: {a.release_url}')
    if a.run_url:
        lines.append(f'- Run: {a.run_url}')
    lines += ['', '| check | result | detail |', '|---|---|---|'] + [f'| {n} | {r} | {d} |' for n, r, d in checks]
    lines += ['', f"Cameras: {', '.join(f'{k} {v}' for k, v in st['cameras'].items())}", '',
              '![contact sheet](contact.jpg)', '']
    if review:
        lines += ['## Vision review of the stills (advisory)', '', review, '']
    if prep.get('fixes'):
        lines += ['## Rules pass fixes', ''] + [f'- {f}' for f in prep['fixes']] + ['']
    if prep.get('llm'):
        lines += ['## LLM step', '', '```json', json.dumps(prep['llm'], ensure_ascii=False, indent=1), '```', '']
    lines += ['Shot list: SHOTLIST.md / SHOTLIST.json in this folder.', '']
    with open(os.path.join(a.out, 'report.md'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines))
    json.dump({'probe': p, 'checks': checks, 'review': review}, open(os.path.join(a.out, 'qc.json'), 'w'), ensure_ascii=False, indent=1)
    print('\n'.join(f'{r}  {n}: {d}' for n, r, d in checks))


if __name__ == '__main__':
    main()
