"""The deterministic rules pass. Whatever the model returned (or a hand override), this makes it a legal shot list:

- every value from vocab.json (unknown ones mapped to the nearest allowed one, never an error)
- cuts snapped to word starts, shots contiguous, first at 0, last ending exactly at the voice's end
- shots at least 0.4 s, none longer than 4.5 s (split at a word), pacing pulled into 33-38 shots/min
- first 3 s: at least 3 shots, camera moving from frame 0, no title sign
- last shot held >= 3 s (the loop)
- ~90%+ hard cuts (dissolves capped), no whip pans
- a camera's needs met (macro on an object, ECU on a face, OTS with someone to look over)
- every number in the words gets a counter or sign (macro on numbers)

enforce(raw, words, duration) -> (job_shots, cast, log). stats(shots, duration) -> the checklist numbers.
"""
import copy
import re

from common import vocab

MIN_SHOT = 0.4
MAX_SHOT = 4.5
LAST_MIN = 3.0
RATE_LO, RATE_HI = 33.0, 38.0
SNAP = 0.6

PALETTE = ['#2f6fd8', '#e2403a', '#3fb34f', '#ffb020', '#8a4fd8', '#ff7a1a', '#1fa3a3', '#d84a8a']
HATCOL = ['#ff8a1a', '#f4f4f0', '#1f4fb8', '#e8403a', '#7a5a3a', '#2a2a30', '#ffd23a']
HEX = re.compile(r'^#[0-9a-fA-F]{6}$')

# nearest allowed value for things models tend to say instead
ALIASES = {
    'camera': {
        'wide': 'wide_establish', 'establishing': 'wide_establish', 'wide_shot': 'wide_establish', 'push_in': 'dolly_push_in',
        'dolly_in': 'dolly_push_in', 'zoom_in': 'dolly_push_in', 'push': 'dolly_push_in', 'pull_out': 'dolly_pull_out',
        'zoom_out': 'dolly_pull_out', 'dolly_out': 'dolly_pull_out', 'macro': 'macro_insert', 'insert': 'macro_insert',
        'close_up': 'ecu_face', 'closeup': 'ecu_face', 'cu': 'ecu_face', 'ecu': 'ecu_face', 'reaction': 'ecu_face',
        'medium_shot': 'medium', 'mid': 'medium', 'two_shot': 'medium', 'over_shoulder': 'ots', 'over_the_shoulder': 'ots',
        'tracking': 'ground_track', 'track': 'ground_track', 'tilt_up': 'low_tilt_up', 'low_angle': 'low_tilt_up',
        'crane': 'crane_up', 'orbit': 'orbit_reveal', 'top': 'top_down', 'overhead': 'top_down', 'whip_pan': 'dolly_push_in',
        'static': 'medium', 'held': 'medium', 'hold': 'medium',
    },
    'set': {
        'airport': 'hangar', 'apron': 'hangar', 'runway': 'hangar', 'factory': 'workshop', 'garage': 'workshop', 'shop': 'workshop',
        'house': 'room', 'home': 'room', 'kitchen': 'room', 'bedroom': 'room', 'interior': 'room', 'living_room': 'room',
        'city': 'street', 'town': 'street', 'road': 'street', 'market': 'street', 'park': 'outdoors', 'field': 'outdoors',
        'farm': 'outdoors', 'forest': 'outdoors', 'sky': 'outdoors', 'mountain': 'outdoors', 'beach': 'sea', 'ocean': 'sea',
        'ship': 'sea', 'boat': 'sea', 'laboratory': 'lab', 'classroom': 'lab', 'school': 'lab', 'wind_tunnel': 'lab',
        'bank': 'office', 'court': 'office', 'hospital': 'lab', 'moon': 'space', 'sand': 'desert', 'egypt': 'desert',
    },
    'expression': {'happy': 'smirk', 'smile': 'smirk', 'smiling': 'smirk', 'confident': 'smug', 'calm': 'neutral', 'sad': 'worried',
                   'scared': 'worried', 'afraid': 'worried', 'fear': 'worried', 'surprised': 'shock', 'shocked': 'shock',
                   'mad': 'angry', 'furious': 'angry', 'laughing': 'laugh', 'focused': 'determined', 'serious': 'determined',
                   'bored': 'sleepy', 'tired': 'sleepy', 'evil': 'smirk', 'proud': 'smug', 'cold': 'neutral'},
    'pose': {'stand': 'down', 'standing': 'down', 'idle': 'down', 'pointing': 'point', 'arms_crossed': 'cross', 'crossed': 'cross',
             'hands_on_hips': 'hips', 'waving': 'wave', 'run': 'walk', 'running': 'walk', 'walking': 'walk', 'cheer': 'up',
             'celebrate': 'up', 'panic': 'flail', 'hold': 'raise', 'holding': 'raise', 'lift': 'raise', 'work': 'hammer',
             'working': 'hammer', 'laugh': 'belly', 'drive': 'wheel', 'driving': 'wheel', 'push': 'throw', 'shove': 'throw'},
}


def _norm_key(s):
    return re.sub(r'[^a-z0-9]+', '_', str(s or '').strip().lower()).strip('_')


def pick(value, allowed, kind=None, default=None):
    k = _norm_key(value)
    if k in allowed:
        return k
    if kind and k in ALIASES.get(kind, {}):
        return ALIASES[kind][k]
    for a in allowed:  # 'dolly_push_in_slow' -> 'dolly_push_in'
        if k.startswith(a) or (len(k) > 3 and a.startswith(k)):
            return a
    return default if default is not None else allowed[0]


def _color(c, fallback):
    return c if isinstance(c, str) and HEX.match(c) else fallback


def brighten(c, min_s=0.6, min_v=0.86):
    """the house look is bright and saturated: lift dull costume colours (browns, greys) into it, keep the hue"""
    import colorsys
    if not (isinstance(c, str) and HEX.match(c)):
        return c
    r, g, b = (int(c[i:i + 2], 16) / 255 for i in (1, 3, 5))
    h, sat, v = colorsys.rgb_to_hsv(r, g, b)
    if sat < 0.12:  # grey/white/black: keep greys only if light; dark greys become navy
        return c if v > 0.8 else '#2f4f8f'
    sat, v = max(sat, min_s), max(v, min_v)
    r, g, b = colorsys.hsv_to_rgb(h, sat, v)
    return '#%02x%02x%02x' % (round(r * 255), round(g * 255), round(b * 255))


def _num(v, d):
    try:
        f = float(v)
        return f if f == f else d
    except (TypeError, ValueError):
        return d


# ---------------------------------------------------------------- sanitizing
def sanitize_cast(raw_cast, V):
    out = []
    seen = set()
    for i, c in enumerate(raw_cast if isinstance(raw_cast, list) else []):
        if not isinstance(c, dict):
            continue
        cid = _norm_key(c.get('id') or f'c{i}') or f'c{i}'
        if cid in seen:
            continue
        seen.add(cid)
        out.append({
            'id': cid,
            'body': brighten(_color(c.get('body'), PALETTE[i % len(PALETTE)])),
            'hat': pick(c.get('hat', 'cap'), V['hats'], default='cap'),
            'hat_color': brighten(_color(c.get('hat_color'), HATCOL[i % len(HATCOL)]), 0.5, 0.7),
            'hair': _color(c.get('hair'), '#3a2a1e'),
            'mustache': bool(c.get('mustache', False)),
            'glasses': bool(c.get('glasses', False)),
            'belly': max(0.0, min(1.0, _num(c.get('belly', 0), 0))),
            'height': max(1.2, min(1.8, _num(c.get('height', 1.55), 1.55))),
            'blush': bool(c.get('blush', False)),
            **({'name': str(c['name'])[:40]} if c.get('name') else {}),
        })
    return out


def sanitize_shot(s, V, cast_ids, words):
    sh = {}
    if 'from_word' in s or 'to_word' in s:
        n = len(words)
        a = int(max(0, min(n - 1, _num(s.get('from_word', 0), 0))))
        b = int(max(a, min(n - 1, _num(s.get('to_word', a), a))))
        sh['start'], sh['end'] = words[a]['s'], words[b]['e']
    else:
        sh['start'] = _num(s.get('start'), 0.0)
        sh['end'] = _num(s.get('end'), sh['start'] + 1.0)
    sh['camera'] = pick(s.get('camera'), V['cameras'], 'camera', 'dolly_push_in')
    sh['set'] = pick(s.get('set'), V['sets'], 'set', 'outdoors')
    sh['time'] = pick(s.get('time', 'day'), V['times'], default='day')
    chars = []
    for c in (s.get('characters') or [])[:4]:
        if isinstance(c, str):
            c = {'id': c}
        if not isinstance(c, dict):
            continue
        cid = _norm_key(c.get('id'))
        if not cid:
            continue
        if cid not in cast_ids:
            cast_ids.append(cid)
        chars.append({
            'id': cid,
            'slot': pick(c.get('slot', 'center'), V['slots'], default='center'),
            'expression': pick(c.get('expression', 'neutral'), V['expressions'], 'expression', 'neutral'),
            'pose': pick(c.get('pose', 'down'), V['poses'], 'pose', 'down'),
            'facing': pick(c.get('facing', 'camera'), V['facings'], default='camera'),
            'flush': bool(c.get('flush', False)),
            'steam': bool(c.get('steam', False)),
            'talk': bool(c.get('talk', False)),
            'sweat': bool(c.get('sweat', False)),
        })
    # one id once per shot
    uniq = {}
    for c in chars:
        uniq.setdefault(c['id'], c)
    sh['characters'] = list(uniq.values())
    props = []
    for p in (s.get('props') or [])[:5]:
        if isinstance(p, str):
            p = {'type': p}
        if not isinstance(p, dict):
            continue
        t = _norm_key(p.get('type'))
        q = {'type': t if t in V['props'] else 'crate', 'slot': pick(p.get('slot', 'front'), V['prop_slots'], default='front')}
        lab = p.get('label')
        if t not in V['props'] and t and not lab:
            lab = str(p.get('type'))[:18]
        if lab:
            q['label'] = str(lab)[:24]
        if p.get('color') and HEX.match(str(p.get('color'))):
            q['color'] = p['color']
        if p.get('scale') is not None:
            q['scale'] = max(0.3, min(3.0, _num(p.get('scale'), 1)))
        q['action'] = pick(p.get('action', 'none'), V['prop_actions'], default='none')
        props.append(q)
    sh['props'] = props
    sg = s.get('sign')
    if isinstance(sg, str):
        sg = {'text': sg}
    if isinstance(sg, dict) and str(sg.get('text') or '').strip():
        sh['sign'] = {'text': str(sg['text']).strip()[:40], 'kind': pick(sg.get('kind', 'board'), V['sign_kinds'], default='board'),
                      'slot': pick(sg.get('slot', 'back'), V['sign_slots'], default='back')}
    else:
        sh['sign'] = None
    num = s.get('number')
    sh['number'] = str(num).strip()[:14] if num not in (None, '', False) else None
    sh['fx'] = [f for f in dict.fromkeys(_norm_key(x) for x in (s.get('fx') or [])) if f in V['fx']][:3]
    sfx = []
    for x in (s.get('sfx') or [])[:3]:
        if isinstance(x, dict):
            tag, at = _norm_key(x.get('tag')), max(0.0, _num(x.get('at', 0), 0))
        else:
            tag, at = _norm_key(x), 0.0
        if tag in V['sfx']:
            sfx.append({'tag': tag, 'at': round(at, 2)})
    sh['sfx'] = sfx
    tr = _norm_key(s.get('transition', 'cut'))
    sh['transition'] = 'dissolve' if tr in ('dissolve', 'crossfade', 'fade') else 'cut'
    sh['focus'] = str(s.get('focus') or '')
    if s.get('text'):
        sh['text'] = str(s['text'])[:200]
    return sh


def fix_focus(sh):
    f = sh.get('focus', '')
    ok = False
    if f.startswith('char:'):
        ok = any(c['id'] == _norm_key(f[5:]) for c in sh['characters'])
        if ok:
            f = 'char:' + _norm_key(f[5:])
    elif f.startswith('prop:'):
        try:
            ok = 0 <= int(f[5:]) < len(sh['props'])
        except ValueError:
            ok = False
    elif f == 'sign':
        ok = sh['sign'] is not None
    elif f == 'number':
        ok = sh['number'] is not None
    elif f == 'set':
        ok = True
    if not ok:
        if sh['characters']:
            f = 'char:' + sh['characters'][0]['id']
        elif sh['props']:
            f = 'prop:0'
        elif sh['sign']:
            f = 'sign'
        elif sh['number']:
            f = 'number'
        else:
            f = 'set'
    sh['focus'] = f


def object_focus(sh):
    if sh['number']:
        return 'number'
    if sh['props']:
        return 'prop:0'
    if sh['sign']:
        return 'sign'
    return None


def fix_camera_needs(sh, log, i):
    cam = sh['camera']
    if cam == 'macro_insert' and not (sh['focus'].startswith('prop:') or sh['focus'] in ('sign', 'number')):
        of = object_focus(sh)
        if of:
            sh['focus'] = of
        elif sh['characters']:
            sh['camera'] = 'ecu_face'
            log.append(f'shot {i + 1}: macro_insert had no object -> ecu_face')
        else:
            sh['camera'] = 'dolly_push_in'
    if sh['camera'] in ('ecu_face', 'ots', 'medium') and not sh['characters']:
        new = 'macro_insert' if object_focus(sh) else 'dolly_push_in'
        log.append(f'shot {i + 1}: {sh["camera"]} without a character -> {new}')
        sh['camera'] = new
        if new == 'macro_insert':
            sh['focus'] = object_focus(sh)
    if sh['camera'] == 'ecu_face' and not sh['focus'].startswith('char:'):
        sh['focus'] = 'char:' + sh['characters'][0]['id']


# ---------------------------------------------------------------- timing
def word_starts(words):
    return [w['s'] for w in words]


def snap(t, starts, limit=SNAP):
    best = min(starts, key=lambda s: abs(s - t)) if starts else t
    return best if abs(best - t) <= limit else t


def alt_camera(sh):
    cam = sh['camera']
    if cam == 'wide_establish':
        return 'dolly_push_in'
    if cam in ('dolly_push_in', 'medium', 'ots', 'low_tilt_up', 'crane_up', 'crane_down', 'orbit_reveal', 'ground_track', 'top_down', 'dolly_pull_out'):
        return 'ecu_face' if sh['characters'] else ('macro_insert' if object_focus(sh) else 'wide_establish')
    if cam == 'ecu_face':
        return 'macro_insert' if object_focus(sh) else 'medium'
    if cam == 'macro_insert':
        return 'ecu_face' if sh['characters'] else 'dolly_push_in'
    return 'dolly_push_in'


def split_shot(shots, i, t, log, why):
    a = shots[i]
    b = copy.deepcopy(a)
    a['end'] = t
    b['start'] = t
    b['transition'] = 'cut'
    b['camera'] = alt_camera(a)
    b['sfx'] = []
    if b['camera'] == 'ecu_face' and b['characters']:
        # the reaction: the last-named character
        b['focus'] = 'char:' + b['characters'][-1]['id']
    elif b['camera'] == 'macro_insert':
        b['focus'] = object_focus(b) or b['focus']
    fix_focus(b)
    shots.insert(i + 1, b)
    log.append(f'split shot {i + 1} at {t:.2f}s ({why})')


def inner_starts(starts, a, b, margin=MIN_SHOT):
    return [s for s in starts if a + margin <= s <= b - margin]


def best_split(starts, a, b, target=None):
    c = inner_starts(starts, a, b)
    if not c:
        return None
    mid = target if target is not None else (a + b) / 2
    return min(c, key=lambda s: abs(s - mid))


def contiguous(shots, duration):
    shots.sort(key=lambda s: s['start'])
    for i, s in enumerate(shots):
        s['start'] = 0.0 if i == 0 else shots[i - 1]['end']
        if i + 1 < len(shots):
            s['end'] = max(s['start'], shots[i + 1]['start'])
        else:
            s['end'] = duration


def merge_short(shots, log):
    i = 0
    while i < len(shots) and len(shots) > 1:
        d = shots[i]['end'] - shots[i]['start']
        if d < MIN_SHOT - 1e-6:
            if i == 0:
                shots[1]['start'] = 0.0
                del shots[0]
            else:
                shots[i - 1]['end'] = shots[i]['end']
                del shots[i]
            log.append(f'merged a {d:.2f}s shot into its neighbour')
            continue
        i += 1


def rate(shots, duration):
    return len(shots) / max(duration, 1e-6) * 60


# ---------------------------------------------------------------- the pass
def enforce(raw, words, duration, title=None):
    V = vocab()
    log = []
    if not isinstance(raw, dict):
        raise ValueError('shot list must be a JSON object')
    cast = sanitize_cast(raw.get('cast'), V)
    cast_ids = [c['id'] for c in cast]
    shots = [sanitize_shot(s, V, cast_ids, words) for s in (raw.get('shots') or []) if isinstance(s, dict)]
    if not shots:
        raise ValueError('shot list has no shots')
    # characters named in shots but missing from the cast get a generated costume
    for i, cid in enumerate(cast_ids):
        if cid not in [c['id'] for c in cast]:
            cast.append(sanitize_cast([{'id': cid}], V)[0] | {'body': PALETTE[i % len(PALETTE)], 'hat_color': HATCOL[i % len(HATCOL)]})
            log.append(f'cast: added a costume for "{cid}"')
    starts = word_starts(words)
    # 1. cuts on words, contiguous, exact cover
    shots.sort(key=lambda s: s['start'])
    for s in shots[1:]:
        s['start'] = snap(min(max(s['start'], 0), duration), starts)
    shots = [s for s in shots if s['start'] < duration - 0.05] or shots[:1]
    contiguous(shots, duration)
    merge_short(shots, log)
    contiguous(shots, duration)
    for i, s in enumerate(shots):
        fix_focus(s)
        fix_camera_needs(s, log, i)
    # 2. nothing over MAX_SHOT (the last shot is allowed its hold; it is handled below)
    i = 0
    while i < len(shots) - 1:
        s = shots[i]
        if s['end'] - s['start'] > MAX_SHOT:
            t = best_split(starts, s['start'], s['end'])
            if t is not None:
                split_shot(shots, i, t, log, f'over {MAX_SHOT}s')
                continue
        i += 1
    # 3. the last shot held >= 3 s
    last = shots[-1]
    if duration - last['start'] < LAST_MIN:
        target = duration - LAST_MIN
        cands = [s for s in starts if s <= target + 0.02]
        t = max(cands) if cands else max(0.0, target)
        while len(shots) > 1 and shots[-2]['start'] > t - MIN_SHOT:
            del shots[-2]
            log.append('last shot: removed a shot it swallowed')
        shots[-1]['start'] = t
        if len(shots) > 1:
            shots[-2]['end'] = t
        log.append(f'last shot held from {t:.2f}s ({duration - t:.2f}s)')
    elif duration - last['start'] > 6.0:
        t = best_split(starts, last['start'], duration, duration - 3.2)
        if t is not None and duration - t >= LAST_MIN - 0.3:
            split_shot(shots, len(shots) - 1, t, log, 'last shot too long; kept a ~3s hold')
            shots[-1]['camera'] = shots[-2]['camera'] if shots[-2]['camera'] != 'ecu_face' else 'dolly_pull_out'
    # 4. first 3 s: at least 3 shots
    guard = 0
    while sum(1 for s in shots if s['start'] < 3.0) < 3 and guard < 6:
        guard += 1
        early = [(i, s) for i, s in enumerate(shots) if s['start'] < 3.0]
        i, s = max(early, key=lambda x: min(x[1]['end'], 3.0 + MIN_SHOT) - x[1]['start'])
        t = best_split(starts, s['start'], min(s['end'], 3.0 + MIN_SHOT), (s['start'] + min(s['end'], 3.0)) / 2)
        if t is None or t >= 3.0:
            log.append('first 3 s: could not add a third shot (words too long)')
            break
        split_shot(shots, i, t, log, 'first 3 s need 3 shots')
    # 5. pacing
    guard = 0
    while rate(shots, duration) < RATE_LO and guard < 40:
        guard += 1
        cands = [(i, s) for i, s in enumerate(shots[:-1]) if s['end'] - s['start'] > 1.6]
        done = False
        for i, s in sorted(cands, key=lambda x: -(x[1]['end'] - x[1]['start'])):
            t = best_split(starts, s['start'], s['end'])
            if t is not None and t - s['start'] >= 0.5 and s['end'] - t >= 0.5:
                split_shot(shots, i, t, log, 'pacing under 33 shots/min')
                done = True
                break
        if not done:
            break
    guard = 0
    while rate(shots, duration) > RATE_HI + 2 and guard < 40:
        guard += 1
        pairs = [(i, shots[i + 1]['end'] - shots[i]['start']) for i in range(len(shots) - 2) if shots[i]['set'] == shots[i + 1]['set']]
        pairs = [p for p in pairs if p[1] <= 2.4 and shots[p[0]]['start'] >= 3.0]
        if not pairs:
            break
        i, _ = min(pairs, key=lambda p: p[1])
        shots[i]['end'] = shots[i + 1]['end']
        shots[i]['sfx'] = shots[i]['sfx'] + shots[i + 1]['sfx']
        del shots[i + 1]
        log.append('merged two short shots (pacing over 40/min)')
    contiguous(shots, duration)
    # 6. opening, transitions, title, numbers
    if shots[0]['camera'] in ('medium', 'wide_establish', 'top_down'):
        log.append(f'shot 1: {shots[0]["camera"]} -> dolly_push_in (camera moving from frame 1)')
        shots[0]['camera'] = 'dolly_push_in'
    shots[0]['transition'] = 'cut'
    max_diss = max(1, int(len(shots) * 0.08))
    nd = 0
    for s in shots[1:]:
        if s['transition'] == 'dissolve':
            nd += 1
            if nd > max_diss or s['end'] - s['start'] < 0.8:
                s['transition'] = 'cut'
                log.append('dissolve -> cut (over 8% or too short)')
    if title:
        tn = re.sub(r'\W+', '', title)
        for s in shots:
            if s['start'] < 3.0 and s['sign'] and tn and re.sub(r'\W+', '', s['sign']['text']) == tn:
                s['sign'] = None
                log.append('removed a title sign from the first 3 s')
    # numbers on signs must be numbers the narration says (small models invent them)
    from common import caption_words
    said = {re.sub(r'[^0-9]', '', w['w']) for w in caption_words(words) if re.search(r'\d', w['w'])}
    for i, s in enumerate(shots):
        if s['sign'] and re.search(r'\d', s['sign']['text']):
            if re.sub(r'[^0-9]', '', s['sign']['text']) not in said and not any(n and n in re.sub(r'[^0-9]', '', s['sign']['text']) for n in said):
                log.append(f'shot {i + 1}: dropped sign "{s["sign"]["text"]}" (number not in the narration)')
                s['sign'] = None
        if s['number'] and re.sub(r'[^0-9]', '', s['number']) not in said:
            s['number'] = None
    # a new place opens wide (unless the shot is an insert on a number/prop)
    for i in range(1, len(shots) - 1):
        if shots[i]['set'] != shots[i - 1]['set'] and shots[i]['camera'] not in ('macro_insert', 'wide_establish') and shots[i]['start'] >= 3.0:
            log.append(f'shot {i + 1}: new place ({shots[i]["set"]}) -> wide_establish')
            shots[i]['camera'] = 'wide_establish'
    # variety: never the same camera on three shots in a row
    for i in range(2, len(shots) - 1):
        if shots[i]['camera'] == shots[i - 1]['camera'] == shots[i - 2]['camera']:
            new = alt_camera(shots[i])
            if new == shots[i]['camera']:
                new = 'wide_establish' if shots[i]['camera'] != 'wide_establish' else 'dolly_push_in'
            log.append(f'shot {i + 1}: third {shots[i]["camera"]} in a row -> {new}')
            shots[i]['camera'] = new
            if new == 'macro_insert':
                shots[i]['focus'] = object_focus(shots[i]) or shots[i]['focus']
            elif new == 'ecu_face' and shots[i]['characters']:
                shots[i]['focus'] = 'char:' + shots[i]['characters'][-1]['id']
            elif new == 'wide_establish':
                shots[i]['focus'] = 'set'
    for i, s in enumerate(shots):
        spoken = [w['w'] for w in words if s['start'] - 0.01 <= w['s'] < s['end'] - 0.01]
        s['text'] = ' '.join(spoken)
        cw = caption_words([w for w in words if s['start'] - 0.01 <= w['s'] < s['end'] - 0.01])
        digits = [w['w'] for w in cw if re.search(r'\d', w['w'])]
        if digits and not s['number'] and not (s['sign'] and re.search(r'\d', s['sign']['text'])):
            s['number'] = digits[0]
            log.append(f'shot {i + 1}: added a counter for "{digits[0]}"')
        fix_focus(s)
        fix_camera_needs(s, log, i)
        s['start'] = round(s['start'], 3)
        s['end'] = round(s['end'], 3)
    shots[-1]['end'] = round(duration, 3)
    return shots, cast, log


def stats(shots, duration):
    lens = [s['end'] - s['start'] for s in shots]
    n = len(shots)
    cams = {}
    for s in shots:
        cams[s['camera']] = cams.get(s['camera'], 0) + 1
    return {
        'shots': n,
        'per_min': round(n / duration * 60, 1),
        'mean': round(sum(lens) / n, 2),
        'under_2s_pct': round(100 * sum(1 for x in lens if x < 2.0) / n, 1),
        'max': round(max(lens), 2),
        'min': round(min(lens), 2),
        'hard_cut_pct': round(100 * sum(1 for s in shots if s['transition'] == 'cut') / n, 1),
        'first_3s_shots': sum(1 for s in shots if s['start'] < 3.0),
        'last_shot': round(lens[-1], 2),
        'cameras': dict(sorted(cams.items(), key=lambda kv: -kv[1])),
        'signs': sum(1 for s in shots if s['sign']),
        'counters': sum(1 for s in shots if s['number']),
        'covers': abs(shots[0]['start']) < 1e-6 and abs(shots[-1]['end'] - duration) < 1e-3 and all(abs(shots[i]['end'] - shots[i + 1]['start']) < 1e-6 for i in range(n - 1)),
    }
