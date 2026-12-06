#!/usr/bin/env python3
"""Post-render QA for a channel Short (Production Bible v2026-12-06b, section 19.3).

usage: python3 scripts/short_qa.py VIDEO.mp4 --voice public/<slug>/voice.wav --words src/films/<slug>/words.json --out review/<slug>/qa
writes: qa_report.md (PASS/FAIL per check), contact_1fps.jpg, caption_sync.jpg (+ caption_sync.md), luma.csv
exit code 0 only when every hard check passes.
"""
import argparse, csv, json, math, os, subprocess, sys
import numpy as np

def sh(*a):
    return subprocess.run(a, check=True, capture_output=True, text=True).stdout

def probe(path):
    j = json.loads(sh('ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', path))
    v = next(s for s in j['streams'] if s['codec_type'] == 'video')
    a = [s for s in j['streams'] if s['codec_type'] == 'audio']
    return j, v, a

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('video'); ap.add_argument('--voice'); ap.add_argument('--words'); ap.add_argument('--out', default='qa')
    ap.add_argument('--night', default='', help='comma list of start-end seconds that are night scenes, e.g. 26-41')
    ap.add_argument('--patch', action='append', default=[], help='t,x,y,w,h in full-res px: mean luma of a face/prop box (night face >= 90, eye white >= 200)')
    o = ap.parse_args()
    os.makedirs(o.out, exist_ok=True)
    rows, ok = [], True
    def check(name, passed, detail, hard=True):
        nonlocal ok
        rows.append((name, 'PASS' if passed else ('FAIL' if hard else 'WARN'), detail))
        if hard and not passed: ok = False

    j, v, a = probe(o.video)
    dur = float(j['format']['duration'])
    fr = v['r_frame_rate']; nb = int(v.get('nb_frames', 0))
    check('1 size 1080x1920', (v['width'], v['height']) == (1080, 1920), f"{v['width']}x{v['height']}")
    check('2 fps 30', fr == '30/1', fr)
    check('3 codecs h264 + aac', v['codec_name'] == 'h264' and bool(a) and a[0]['codec_name'] == 'aac', f"{v['codec_name']} / {a[0]['codec_name'] if a else 'NO AUDIO'}")
    check('4 pixel format yuv420p', v.get('pix_fmt') == 'yuv420p', v.get('pix_fmt'))
    if o.voice:
        vd = float(json.loads(sh('ffprobe', '-v', 'error', '-show_format', '-of', 'json', o.voice))['format']['duration'])
        want = math.floor(vd * 30)
        check('5 frames = floor(voice x 30)', nb == want, f'{nb} frames, want {want} (voice {vd:.3f} s)')
        check('6 voice 55-67 s', 55 <= vd <= 67, f'{vd:.2f} s')
    # luma per 0.5 s on a 108x192 proxy
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', o.video, '-vf', 'fps=2,scale=108:192,format=gray', '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout
    fr_ = np.frombuffer(raw, np.uint8).reshape(-1, 192, 108)
    night = []
    for span in filter(None, o.night.split(',')):
        s, e = map(float, span.split('-')); night.append((s, e))
    low, lowd, flat = [], [], []
    with open(os.path.join(o.out, 'luma.csv'), 'w', newline='') as f:
        w = csv.writer(f); w.writerow(['t', 'mean', 'centre_mean', 'dark_pct', 'std', 'night'])
        for i, im in enumerate(fr_):
            t = i / 2; c = im[40:150, 20:88]
            mean, cm, dk, sd = im.mean(), c.mean(), (im < 40).mean() * 100, im.astype(float).std()
            p95 = np.percentile(im, 95)
            isn = any(s <= t < e for s, e in night)
            w.writerow([t, round(mean, 1), round(cm, 1), round(dk, 1), round(sd, 1), int(isn)])
            if isn:
                if mean < 85 or dk > 12 or p95 < 170: low.append(f'{t:.1f}s(mean {mean:.0f}, p95 {p95:.0f}, dark {dk:.0f}%)')
            elif (mean < 100 and p95 < 200) or dk > 12: lowd.append(f'{t:.1f}s(mean {mean:.0f}, p95 {p95:.0f}, dark {dk:.0f}%)')
            if sd < 14: flat.append(f'{t:.1f}s(std {sd:.0f})')
    check('7 night lighting floor (Bible 17: mean>=85, p95>=170, <=12% px under 40)', not low, '; '.join(low[:12]) or ('all night samples above floor' if night else 'no --night spans given'))
    check('7d day exposure (mean>=100 or p95>=200; a dark-bodied ECU may trip it: look, then measure the face with --patch)', not lowd, '; '.join(lowd[:12]) or 'ok', hard=False)
    check('8 no flat/occluded frame (luma std >= 14)', not flat, '; '.join(flat[:12]) or 'none', hard=False)
    for pt in o.patch:
        t, x, y, w_, h_ = map(float, pt.split(','))
        b = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(t), '-i', o.video, '-frames:v', '1', '-vf', f'crop={int(w_)}:{int(h_)}:{int(x)}:{int(y)},format=gray', '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout
        m = np.frombuffer(b, np.uint8).mean()
        check(f'7b patch {pt}', m >= 90, f'mean luma {m:.0f} (night face floor 90)', hard=False)
    # contact sheet, 1 frame per second, with timestamps
    cols = 8; n = math.ceil(dur); rws = math.ceil(n / cols)
    sh('ffmpeg', '-v', 'error', '-y', '-i', o.video, '-vf',
       f"fps=1,scale=270:-1,drawtext=text='%{{pts\\:hms}}':x=6:y=6:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.5,tile={cols}x{rws}",
       '-frames:v', '1', os.path.join(o.out, 'contact_1fps.jpg'))
    # caption sync: 12 words spread over the film, frame at word start + 0.12 s
    if o.words:
        ws = json.load(open(o.words))
        pick = [ws[round(k * (len(ws) - 1) / 11)] for k in range(12)]
        md = ['| # | t (s) | expected caption word |', '|---|---|---|']
        tiles = []
        for k, wd in enumerate(pick):
            t = min(dur - 0.04, wd['s'] + 0.12)
            p = os.path.join(o.out, f'_cap{k:02d}.jpg')
            sh('ffmpeg', '-v', 'error', '-y', '-ss', f'{t:.3f}', '-i', o.video, '-frames:v', '1', '-vf',
               f"scale=270:-1,drawtext=text='{k+1}  {t:.2f}s':x=6:y=6:fontsize=20:fontcolor=yellow:box=1:boxcolor=black@0.6", p)
            tiles.append(p); md.append(f"| {k+1} | {t:.2f} | {wd['w']} |")
        sh('ffmpeg', '-v', 'error', '-y', *sum([['-i', p] for p in tiles], []), '-filter_complex',
           ''.join(f'[{i}:v]' for i in range(12)) + 'xstack=inputs=12:layout=' + '|'.join(f'{(i%6)*270}_{(i//6)}' if i < 6 else f'{(i%6)*270}_h0' for i in range(12)),
           os.path.join(o.out, 'caption_sync.jpg'))
        for p in tiles: os.remove(p)
        open(os.path.join(o.out, 'caption_sync.md'), 'w').write('Each tile must show its expected word in the caption (manual check, 12/12).\n\n' + '\n'.join(md) + '\n')
        last = ws[-1]['e']
        check('9 last word ends before video end', last <= dur + 0.04, f'last word ends {last:.2f} s, video {dur:.2f} s')
    rep = ['# Post-render QA', f'video: `{o.video}`  duration {dur:.3f} s', '', '| check | result | detail |', '|---|---|---|']
    rep += [f'| {a} | {b} | {c} |' for a, b, c in rows]
    rep += ['', 'Manual: open contact_1fps.jpg (Bible 19.1 items) and caption_sync.jpg (12/12 words match).', '', f'**OVERALL: {"PASS" if ok else "FAIL"}**']
    open(os.path.join(o.out, 'qa_report.md'), 'w').write('\n'.join(rep) + '\n')
    print('\n'.join(rep))
    sys.exit(0 if ok else 1)

if __name__ == '__main__':
    main()
