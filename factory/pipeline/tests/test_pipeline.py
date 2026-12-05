"""Unit tests for the LLM step (mocked replies) and the rules pass. Run: python3 factory/pipeline/tests/test_pipeline.py
(or pytest). No network, no key."""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import llm  # noqa: E402
from common import caption_words, parse_timestamps  # noqa: E402
from enforce import enforce, stats  # noqa: E402

TS = os.path.join(os.path.dirname(os.path.dirname(HERE)), 'inbox', 'wing-test', 'timestamps.txt')
DUR = 63.11


def words():
    if os.path.exists(TS):
        return parse_timestamps(open(TS, encoding='utf-8').read())
    # a synthetic narration if the sample job is not checked out
    out, t = [], 0.0
    for i in range(150):
        out.append({'w': f'w{i}', 's': round(t, 2), 'e': round(t + 0.35, 2), 'p': ''})
        t += 0.42
    return out


def fake_shot(sid, cam='dolly_push_in', st='workshop'):
    return {'id': sid, 'camera': cam, 'set': st, 'focus': 'char:hero',
            'characters': [{'id': 'hero', 'slot': 'center', 'expression': 'determined', 'pose': 'point'}],
            'props': [{'type': 'gear', 'slot': 'right'}], 'sign': None, 'fx': [], 'sfx': ['whoosh'], 'transition': 'cut'}


class FakeChat:
    """stands in for llm.chat: first reply broken (fenced + a bad enum), then a valid one"""

    def __init__(self, segs, broken_first=True):
        self.segs = segs
        self.calls = []
        self.broken_first = broken_first

    def __call__(self, cfg, messages, schema=None, name='out', log=print):
        self.calls.append((name, messages[-1]['content'][:80]))
        if name == 'plan':
            return json.dumps({'title': 'test', 'cast': [{'id': 'hero', 'body': '#2f6fd8', 'hat': 'cap', 'hat_color': '#ff8a1a'}], 'places': ['workshop']})
        ids = [s['id'] for s in self.segs]
        if name == 'shots':  # chunked: ids named in the prompt
            import re
            m = re.search(r'ids (\d+)\.\.(\d+)', messages[-1]['content'])
            if m:
                ids = list(range(int(m.group(1)), int(m.group(2)) + 1))
            elif 'corrected' in messages[-1]['content']:
                m = re.search(r'ids (\d+)\.\.(\d+)', messages[-3]['content'])
                ids = list(range(int(m.group(1)), int(m.group(2)) + 1))
        if self.broken_first and len(self.calls) == 1 + (name == 'shots'):
            bad = {'title': 'x', 'cast': [{'id': 'hero', 'body': '#2f6fd8', 'hat': 'cap', 'hat_color': '#ff8a1a'}],
                   'shots': [dict(fake_shot(i), camera='zoom_into_face') for i in ids]}
            if name == 'shots':
                bad.pop('title')
                bad.pop('cast')
            return 'Sure! here it is:\n```json\n' + json.dumps(bad) + '\n```'
        good = {'shots': [fake_shot(i, ['dolly_push_in', 'macro_insert', 'ecu_face', 'wide_establish'][i % 4]) for i in ids]}
        if name == 'shotlist':
            good = {'title': 'test', 'cast': [{'id': 'hero', 'body': '#2f6fd8', 'hat': 'cap', 'hat_color': '#ff8a1a'}], **good}
        return json.dumps(good)


def test_segment():
    w = words()
    s = llm.segment(w, DUR)
    assert s[0]['start'] == 0.0 and abs(s[-1]['end'] - DUR) < 1e-6
    assert all(a['to_word'] + 1 == b['from_word'] for a, b in zip(s, s[1:]))
    assert 25 <= len(s) / DUR * 60 <= 45, len(s)


def test_extract_json():
    assert llm.extract_json('```json\n{"a": 1,}\n```') == {'a': 1}
    assert llm.extract_json('noise {"b": [1, 2]} trailing') == {'b': [1, 2]}
    assert llm.extract_json('<think>hmm</think>{"c": true}') == {'c': True}


def run_mock(chunk):
    w = words()
    segs = llm.segment(w, DUR)
    fake = FakeChat(segs)
    orig = llm.chat
    llm.chat = fake
    try:
        cfg = dict(llm.local_config(), chunk=chunk)
        raw, info = llm.make_shotlist(w, DUR, 'notes', cfg, log=lambda m: None)
    finally:
        llm.chat = orig
    return w, segs, raw, info, fake


def test_llm_single_call_with_repair():
    w, segs, raw, info, fake = run_mock(chunk=0)
    assert info['calls'] == 1 and info['attempts'] == 2, info  # broken first reply, repaired on the second
    assert len(raw['shots']) == len(segs)
    assert raw['shots'][0]['from_word'] == 0 and raw['shots'][-1]['to_word'] == len(w) - 1


def test_llm_chunked():
    w, segs, raw, info, fake = run_mock(chunk=8)
    assert info['calls'] == 1 + (len(segs) + 7) // 8, info
    assert len(raw['shots']) == len(segs)
    shots, cast, log = enforce(raw, w, DUR)
    st = stats(shots, DUR)
    assert st['covers'] and st['first_3s_shots'] >= 3 and st['last_shot'] >= 2.9, st


def test_enforce_garbage():
    w = words()
    raw = {'cast': [{'id': 'Boss Man', 'body': 'red', 'hat': 'crown'}],
           'shots': [{'start': 0, 'end': 20, 'camera': 'zoom', 'set': 'airport', 'characters': ['boss man', {'id': 'x', 'pose': 'running'}],
                      'props': ['spaceship', {'type': 'gear', 'action': 'twirl'}], 'sign': 'HELLO', 'fx': ['lasers', 'sparks'], 'transition': 'whip'},
                     {'start': 20.1, 'end': 20.2, 'camera': 'macro', 'set': 'moon'},
                     {'start': 20.2, 'end': 62.0, 'camera': 'ecu', 'set': 'kitchen', 'transition': 'dissolve'}]}
    shots, cast, log = enforce(raw, w, DUR, title='HELLO')
    st = stats(shots, DUR)
    assert st['covers'], st
    assert st['max'] <= 4.5 or st['last_shot'] == st['max'], st
    assert st['first_3s_shots'] >= 3 and st['last_shot'] >= 2.9, st
    assert 31 <= st['per_min'] <= 40, st
    assert shots[0]['camera'] == 'dolly_push_in' and shots[0]['set'] == 'hangar'
    assert all(s['camera'] != 'ecu_face' or s['characters'] for s in shots)
    assert {c['id'] for c in cast} >= {'boss_man', 'x'}
    assert shots[0]['props'][0]['type'] == 'crate' and shots[0]['props'][0]['label']  # unknown prop -> labelled crate
    starts = {x['s'] for x in w}
    assert all(s['start'] in starts or s['start'] == 0.0 for s in shots), 'cuts on word starts'


def test_captions_digits():
    ws = [{'w': '40', 's': 0, 'e': 0.2, 'p': ''}, {'w': 'ألف', 's': 0.2, 'e': 0.4, 'p': ''}, {'w': 'بمليون', 's': 0.5, 'e': 0.9, 'p': ''},
          {'w': '٣', 's': 1, 'e': 1.2, 'p': ''}]
    c = caption_words(ws)
    assert [x['w'] for x in c] == ['40,000', '1,000,000', '3'], c


if __name__ == '__main__':
    n = 0
    for k, f in list(globals().items()):
        if k.startswith('test_') and callable(f):
            f()
            n += 1
            print('ok', k)
    print(f'{n} tests passed')
