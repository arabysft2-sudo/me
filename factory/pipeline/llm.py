"""The LLM step: words + the bible -> a shot list in the scene DSL (factory/DSL.md), provider-agnostic.

Any OpenAI-compatible chat endpoint works:
  - API: LLM_API_KEY (secret) + LLM_BASE_URL + LLM_MODEL (repo variables), see factory/README.md for presets
  - local: a llama.cpp server inside the Actions runner (LOCAL_LLM_URL, set by the workflow when no key is set)

Robust with a mid-strength model:
  1. The words are cut into phrase segments deterministically first (segment()), ~35 a minute, on word boundaries.
     The model never writes times: it returns one shot per segment id, so timing can't drift.
  2. A small "plan" call fixes the cast and places first; the shots come in chunks (all at once for an API model,
     8-10 segments per call for the small local model), each seeing the cast and the previous shot.
  3. Each reply is parsed (fences/garbage stripped), validated against a JSON schema (enums = vocab.json), and on
     failure the errors go back to the model; up to 3 attempts per call. The local server also constrains decoding to
     the schema (llama.cpp json_schema -> grammar), so its replies are valid JSON by construction.
  4. enforce.py then applies the rules deterministically (snap, lengths, first 3 s, last shot, pacing...).

make_shotlist(words, duration, notes, cfg) -> (raw dict with cast + shots using from_word/to_word, info)
"""
import base64
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import BIBLE_COMPACT_PATH, vocab  # noqa: E402

PRESETS = {
    'google': ('https://generativelanguage.googleapis.com/v1beta/openai/', 'gemini-4-hydrogen'),
    'nvidia': ('https://integrate.api.nvidia.com/v1', 'z-ai/glm-5.3-flash'),
    'nvidia-kimi': ('https://integrate.api.nvidia.com/v1', 'moonshotai/kimi-k3.1-pro'),
    'openrouter-qwen': ('https://openrouter.ai/api/v1', 'qwen/qwen4-35b-a3b'),
    'qwen-cloud': ('https://ap-southeast-1.maas.qwencloudapi.com/compatible-mode/v1', 'qwen4-35b-a3b'),
}
VISION_HINTS = ('gemini', 'qwen4', 'qwen3-vl', 'qwen3.5', 'qwen3.6', 'gpt-4o', 'gpt-5', 'kimi', 'glm-4.5v', 'vl', 'vision', 'claude')


def api_config():
    preset = os.environ.get('LLM_PRESET', '').strip()
    base, model = PRESETS.get(preset, PRESETS['google'])
    return {
        'kind': 'api',
        'base_url': os.environ.get('LLM_BASE_URL', '').strip() or base,
        'model': os.environ.get('LLM_MODEL', '').strip() or model,
        'key': os.environ.get('LLM_API_KEY', ''),
        'chunk': int(os.environ.get('LLM_CHUNK', '0') or 0),  # 0: every segment in one call
        'schema_mode': os.environ.get('LLM_SCHEMA_MODE', 'json_object'),  # json_schema | json_object | none
        'timeout': int(os.environ.get('LLM_TIMEOUT', '240')),
        'temperature': float(os.environ.get('LLM_TEMPERATURE', '0.4')),
        'max_tokens': int(os.environ.get('LLM_MAX_TOKENS', '16000')),
    }


def local_config():
    return {
        'kind': 'local',
        'base_url': os.environ.get('LOCAL_LLM_URL', 'http://127.0.0.1:8080/v1'),
        'model': os.environ.get('LOCAL_LLM_MODEL', 'Qwen3.5-4B-Q4_K_M'),
        'key': 'local',
        'chunk': int(os.environ.get('LOCAL_LLM_CHUNK', '8')),
        'schema_mode': 'json_schema',
        'timeout': int(os.environ.get('LOCAL_LLM_TIMEOUT', '900')),
        'temperature': 0.3,
        'max_tokens': 4096,
    }


# ---------------------------------------------------------------- segmentation
def segment(words, duration, per_min=35.0):
    """Phrase segments on word boundaries: break at punctuation and pauses, aim for ~per_min a minute."""
    if not words:
        return []
    target = max(0.9, 60.0 / per_min)  # ~1.7 s
    segs = []
    cur = [0]
    for i in range(1, len(words)):
        a = words[cur[0]]['s']
        prev = words[i - 1]
        gap = words[i]['s'] - prev['e']
        dur = words[i]['s'] - a
        brk = bool(re.search(r'[.,!?;:،؟…]', prev['p'] or '')) or gap > 0.28
        # never split "40 | ألف", or after a little word that leans on the next (في، من، له، ده، ما...)
        glue = (re.fullmatch(r'[\d٠-٩][\d٠-٩,.]*', prev['w']) and words[i]['w'] in ('ألف', 'الف', 'آلاف', 'مليون', 'مليار', 'دولار', 'جنيه')) \
            or (len(prev['w']) <= 2 and not re.search(r'\d', prev['w'])) or prev['w'] in ('اللي', 'على', 'عشان', 'لحد', 'زي', 'إن', 'ان')
        if glue and dur < target * 1.6:
            cur.append(i)
            continue
        if (dur >= target * 0.5 and brk) or dur >= target * 1.05 or len(cur) >= 5:
            segs.append(cur)
            cur = [i]
        else:
            cur.append(i)
    segs.append(cur)
    out = []
    for k, idx in enumerate(segs):
        a, b = idx[0], idx[-1]
        end = words[segs[k + 1][0]]['s'] if k + 1 < len(segs) else duration
        out.append({'id': k + 1, 'from_word': a, 'to_word': b, 'start': round(words[a]['s'] if k else 0.0, 2), 'end': round(end, 2),
                    'text': ' '.join(words[j]['w'] + (words[j]['p'] or '') for j in range(a, b + 1))})
    return out


# ---------------------------------------------------------------- schemas
def schemas():
    V = vocab()
    char = {'type': 'object', 'additionalProperties': False, 'required': ['id', 'slot', 'expression', 'pose'], 'properties': {
        'id': {'type': 'string'}, 'slot': {'enum': V['slots']}, 'expression': {'enum': V['expressions']}, 'pose': {'enum': V['poses']},
        'facing': {'enum': V['facings']}, 'flush': {'type': 'boolean'}, 'steam': {'type': 'boolean'}, 'talk': {'type': 'boolean'}}}
    prop = {'type': 'object', 'additionalProperties': False, 'required': ['type', 'slot'], 'properties': {
        'type': {'enum': V['props']}, 'slot': {'enum': V['prop_slots']}, 'label': {'type': 'string'}, 'action': {'enum': V['prop_actions']}}}
    sign = {'type': ['object', 'null'], 'additionalProperties': False, 'required': ['text', 'kind', 'slot'], 'properties': {
        'text': {'type': 'string'}, 'kind': {'enum': V['sign_kinds']}, 'slot': {'enum': V['sign_slots']}}}
    shot = {'type': 'object', 'additionalProperties': False,
            'required': ['id', 'camera', 'set', 'focus', 'characters', 'props', 'sign', 'fx', 'sfx', 'transition'],
            'properties': {
                'id': {'type': 'integer'}, 'camera': {'enum': V['cameras']}, 'set': {'enum': V['sets']}, 'time': {'enum': V['times']},
                'focus': {'type': 'string'}, 'characters': {'type': 'array', 'maxItems': 4, 'items': char},
                'props': {'type': 'array', 'maxItems': 3, 'items': prop}, 'sign': sign,
                'number': {'type': ['string', 'null']},
                'fx': {'type': 'array', 'maxItems': 2, 'items': {'enum': V['fx']}},
                'sfx': {'type': 'array', 'maxItems': 2, 'items': {'enum': V['sfx']}},
                'transition': {'enum': V['transitions']}}}
    cast = {'type': 'object', 'additionalProperties': False, 'required': ['id', 'body', 'hat', 'hat_color'], 'properties': {
        'id': {'type': 'string'}, 'name': {'type': 'string'}, 'body': {'type': 'string'}, 'hat': {'enum': V['hats']},
        'hat_color': {'type': 'string'}, 'mustache': {'type': 'boolean'}, 'glasses': {'type': 'boolean'}, 'belly': {'type': 'number'}}}
    plan = {'type': 'object', 'additionalProperties': False, 'required': ['title', 'cast', 'places'], 'properties': {
        'title': {'type': 'string'}, 'cast': {'type': 'array', 'minItems': 1, 'maxItems': 5, 'items': cast},
        'places': {'type': 'array', 'maxItems': 4, 'items': {'enum': V['sets']}}}}
    shots = {'type': 'object', 'additionalProperties': False, 'required': ['shots'], 'properties': {
        'shots': {'type': 'array', 'minItems': 1, 'items': shot}}}
    full = {'type': 'object', 'additionalProperties': False, 'required': ['title', 'cast', 'shots'], 'properties': {
        'title': {'type': 'string'}, 'cast': plan['properties']['cast'], 'shots': shots['properties']['shots']}}
    return {'plan': plan, 'shots': shots, 'full': full}


def dsl_text():
    V = vocab()
    j = ', '.join
    return f"""SHOT FIELDS (one shot per segment id; values ONLY from these lists):
- id: the segment id you are drawing
- camera: {j(V['cameras'])}
- set: {j(V['sets'])} (keep the same set while the story stays in one place); time: day|night (default day)
- focus: what the camera looks at: "char:<cast id>" | "prop:<index in props>" | "sign" | "number" | "set"
- characters: up to 4 of {{id (from cast), slot, expression, pose, facing?, flush?, steam?, talk?}}
    slot: {j(V['slots'])}; expression: {j(V['expressions'])}
    pose: {j(V['poses'])}; facing: camera|left|right; flush=true face turns red (anger); steam=true steam from the head; talk=true lips move
- props: up to 3 of {{type, slot, label?, action?}}  type: {j(V['props'])}
    slot: {j(V['prop_slots'])} ("held" = in the first character's hand); label = short text painted on it
    action: {j(V['prop_actions'])}
- sign: null or {{text, kind: {j(V['sign_kinds'])}, slot: {j(V['sign_slots'])}}}. text = 1-3 words copied from the
    narration (Arabic) or its number in digits; only on shots where the key idea needs repeating (about 1 shot in 3)
- number: null or a number to show on a counter (e.g. "40,000") -> use camera macro_insert with focus "number"
- fx: up to 2 of {j(V['fx'])}
- sfx: up to 2 of {j(V['sfx'])}
- transition: cut|dissolve (cut almost always)
VARIETY: never use the same camera on 3 shots in a row; change set when the story changes place; costumes in bright
saturated colours (no browns/greys); cast ids are short English role words (mechanic, chief, worker1).
"""


SYSTEM = """You are the director of a vertical animated Short (Egyptian-Arabic narration). You turn the narration, already
cut into numbered phrase segments, into a shot list in a small JSON scene language. Follow the channel rules exactly.
Make every visual literal to the words of its segment. Reply with JSON only, no prose, no markdown."""


def bible():
    with open(BIBLE_COMPACT_PATH, encoding='utf-8') as f:
        return f.read()


def seg_lines(segs):
    return '\n'.join(f"S{s['id']} [{s['start']:.2f}-{s['end']:.2f}] {s['text']}" for s in segs)


# ---------------------------------------------------------------- transport
class LLMError(Exception):
    pass


def chat(cfg, messages, schema=None, name='out', log=print):
    url = cfg['base_url'].rstrip('/') + '/chat/completions'
    body = {'model': cfg['model'], 'messages': messages, 'temperature': cfg['temperature'], 'max_tokens': cfg['max_tokens']}
    mode = cfg.get('schema_mode', 'json_object')
    if schema is not None and mode == 'json_schema':
        body['response_format'] = {'type': 'json_schema', 'json_schema': {'name': name, 'strict': True, 'schema': schema}}
    elif schema is not None and mode == 'json_object':
        body['response_format'] = {'type': 'json_object'}
    if cfg['kind'] == 'local':
        body['chat_template_kwargs'] = {'enable_thinking': False}
        body['cache_prompt'] = True
    for attempt in range(4):
        req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={
            'Content-Type': 'application/json', 'Authorization': f"Bearer {cfg['key']}"})
        t0 = time.time()
        try:
            local = re.match(r'https?://(127\.0\.0\.1|localhost)', url) is not None
            opener = urllib.request.build_opener(urllib.request.ProxyHandler({})) if local else urllib.request.build_opener()
            with opener.open(req, timeout=cfg['timeout']) as r:
                data = json.loads(r.read().decode())
            msg = data['choices'][0]['message']
            content = msg.get('content') or ''
            if isinstance(content, list):
                content = ''.join(p.get('text', '') for p in content if isinstance(p, dict))
            usage = data.get('usage', {})
            log(f"  {cfg['kind']} call: {time.time() - t0:.1f}s, tokens in {usage.get('prompt_tokens')} out {usage.get('completion_tokens')}")
            return content
        except urllib.error.HTTPError as e:
            txt = e.read().decode(errors='replace')[:500]
            if e.code == 400 and 'response_format' in body:
                log(f'  provider refused response_format ({e.code}); retrying without it')
                body.pop('response_format', None)
                continue
            if e.code in (429, 500, 502, 503, 504) and attempt < 3:
                wait = 10 * (attempt + 1)
                log(f'  HTTP {e.code}, retry in {wait}s: {txt[:120]}')
                time.sleep(wait)
                continue
            raise LLMError(f'HTTP {e.code}: {txt}')
        except (urllib.error.URLError, TimeoutError) as e:
            if attempt < 3:
                log(f'  network error, retry: {e}')
                time.sleep(5)
                continue
            raise LLMError(str(e))
    raise LLMError('no reply')


def extract_json(text):
    t = (text or '').strip()
    t = re.sub(r'<think>.*?</think>', '', t, flags=re.S).strip()
    m = re.search(r'```(?:json)?\s*(.*?)```', t, re.S)
    if m:
        t = m.group(1).strip()
    if not t.startswith('{'):
        a, b = t.find('{'), t.rfind('}')
        if a < 0 or b < 0:
            raise ValueError('no JSON object in the reply')
        t = t[a:b + 1]
    try:
        return json.loads(t)
    except json.JSONDecodeError:
        t2 = re.sub(r',\s*([}\]])', r'\1', t)  # trailing commas
        return json.loads(t2)


def validate(obj, schema):
    try:
        import jsonschema
    except ImportError:  # minimal fallback: required keys only
        return [] if all(k in obj for k in schema.get('required', [])) else ['missing required keys']
    v = jsonschema.Draft202012Validator(schema)
    errs = sorted(v.iter_errors(obj), key=lambda e: list(e.path))
    return [f"{'/'.join(str(p) for p in e.path) or '(root)'}: {e.message[:160]}" for e in errs[:12]]


def ask(cfg, messages, schema, name, log=print, tries=3):
    """one call with parse + validate + repair; returns (obj, attempts, errors left)"""
    msgs = list(messages)
    last_err = []
    for k in range(tries):
        reply = chat(cfg, msgs, schema, name, log)
        try:
            obj = extract_json(reply)
            errs = validate(obj, schema)
        except (ValueError, json.JSONDecodeError) as e:
            obj, errs = None, [f'not valid JSON: {e}']
        if obj is not None and not errs:
            return obj, k + 1, []
        last_err = errs
        log(f'  attempt {k + 1}: {len(errs)} schema errors: {errs[:3]}')
        msgs = list(messages) + [{'role': 'assistant', 'content': (reply or '')[:6000]},
                                 {'role': 'user', 'content': 'Your JSON does not match the schema. Fix these errors and reply with the full corrected JSON only:\n- ' + '\n- '.join(errs)}]
    if obj is not None:
        return obj, tries, last_err  # enforce.py will still sanitize it
    raise LLMError(f'no usable JSON after {tries} attempts: {last_err[:3]}')


# ---------------------------------------------------------------- the step
def make_shotlist(words, duration, notes, cfg, log=print):
    segs = segment(words, duration)
    S = schemas()
    rules = bible()
    dsl = dsl_text()
    info = {'provider': cfg['kind'], 'model': cfg['model'], 'segments': len(segs), 'calls': 0, 'attempts': 0, 'leftover_errors': 0}
    t0 = time.time()
    story = f"STORY NOTES: {notes}\n" if notes else ''
    base = [{'role': 'system', 'content': SYSTEM + '\n\n' + rules + '\n\n' + dsl}]
    chunk = cfg['chunk'] or len(segs)
    if chunk >= len(segs):
        user = (f"{story}NARRATION ({duration:.2f} s), {len(segs)} segments:\n{seg_lines(segs)}\n\n"
                'Return {"title": short title, "cast": [{id (short latin), name, body (#hex costume colour), hat, hat_color (#hex), mustache?, glasses?, belly?}], '
                '"shots": [one shot per segment, ids 1..' + str(len(segs)) + ', in order]}. Shot 1 must start the strange act with dolly_push_in. '
                'The last shot calls back to the opening (same set, same character).')
        obj, att, left = ask(cfg, base + [{'role': 'user', 'content': user}], S['full'], 'shotlist', log)
        info.update(calls=1, attempts=att, leftover_errors=len(left))
        title, cast, shots = obj.get('title', ''), obj.get('cast', []), obj.get('shots', [])
    else:
        plan_user = (f"{story}NARRATION ({duration:.2f} s):\n{seg_lines(segs)}\n\n"
                     'First, the plan only. Return {"title": short title, "cast": [the 2-5 characters: id (short latin), name, body (#hex), hat, hat_color (#hex), mustache?, glasses?, belly?], "places": [the sets the story uses, in order]}.')
        plan, att, left = ask(cfg, base + [{'role': 'user', 'content': plan_user}], S['plan'], 'plan', log)
        info['calls'] += 1
        info['attempts'] += att
        title, cast = plan.get('title', ''), plan.get('cast', [])
        cast_txt = json.dumps({'title': title, 'cast': cast, 'places': plan.get('places', [])}, ensure_ascii=False)
        shots = []
        for c0 in range(0, len(segs), chunk):
            part = segs[c0:c0 + chunk]
            prev = json.dumps(shots[-1], ensure_ascii=False) if shots else 'none (this is the opening: dolly_push_in on the strange act)'
            end_note = ' These include the LAST segment: call back to the opening shot (same set, same character), held.' if c0 + chunk >= len(segs) else ''
            user = (f"PLAN: {cast_txt}\nWHOLE NARRATION: {' '.join(w['w'] for w in words)}\n\nPrevious shot: {prev}\n\n"
                    f"Draw segments {part[0]['id']}-{part[-1]['id']}:\n{seg_lines(part)}\n\n"
                    f'Return {{"shots": [exactly one shot per segment above, ids {part[0]["id"]}..{part[-1]["id"]}]}}.{end_note}')
            obj, att, left = ask(cfg, base + [{'role': 'user', 'content': user}], S['shots'], 'shots', log)
            info['calls'] += 1
            info['attempts'] += att
            info['leftover_errors'] += len(left)
            got = {int(s.get('id', 0)): s for s in obj.get('shots', []) if isinstance(s, dict) and str(s.get('id', '')).lstrip('-').isdigit()}
            for s in part:  # a missing id repeats the previous shot's place with a push-in, so nothing is left blank
                shots.append(got.get(s['id']) or {'id': s['id'], 'camera': 'dolly_push_in', 'set': (shots[-1]['set'] if shots else 'outdoors'),
                                                   'focus': 'set', 'characters': (shots[-1].get('characters', []) if shots else []), 'props': [], 'sign': None, 'fx': [], 'sfx': [], 'transition': 'cut'})
    # segment ids -> word ranges (the model never writes times)
    by_id = {s['id']: s for s in segs}
    out = []
    for i, sh in enumerate(shots):
        sid = sh.get('id') if isinstance(sh.get('id'), int) and sh.get('id') in by_id else (segs[min(i, len(segs) - 1)]['id'])
        seg = by_id[sid]
        sh = dict(sh)
        sh['from_word'], sh['to_word'] = seg['from_word'], seg['to_word']
        sh.pop('id', None)
        out.append(sh)
    info['seconds'] = round(time.time() - t0, 1)
    return {'title': title, 'cast': cast, 'shots': out}, info


# ---------------------------------------------------------------- optional stills review (vision)
def supports_vision(cfg):
    if os.environ.get('LLM_VISION', '').strip() in ('0', 'false', 'no'):
        return False
    if os.environ.get('LLM_VISION', '').strip() in ('1', 'true', 'yes'):
        return True
    return any(h in cfg['model'].lower() for h in VISION_HINTS)


def review_stills(image_path, cfg, log=print):
    """Ask a vision model to flag bad stills on the contact sheet. Never raises; returns text or None."""
    try:
        with open(image_path, 'rb') as f:
            b64 = base64.b64encode(f.read()).decode()
        msgs = [{'role': 'user', 'content': [
            {'type': 'text', 'text': 'This is a contact sheet of 8 stills from an animated vertical Short (bright painted 3D, round white-head stick characters, white Arabic captions near 70% height). '
                                     'For each still (left to right, top to bottom) answer in one short line: OK, or the problem (empty/broken frame, character cut off badly, caption unreadable or off-frame, object blocking the view, too dark, unreadable sign). End with one overall line.'},
            {'type': 'image_url', 'image_url': {'url': f'data:image/jpeg;base64,{b64}'}}]}]
        c = dict(cfg, max_tokens=700, temperature=0.2, schema_mode='none')
        return chat(c, msgs, None, 'review', log).strip()
    except Exception as e:  # noqa: BLE001
        log(f'stills review skipped: {e}')
        return None


if __name__ == '__main__':
    if '--print-dsl' in sys.argv:
        print(dsl_text())
