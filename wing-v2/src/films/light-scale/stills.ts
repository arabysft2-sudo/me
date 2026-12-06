import { getInputProps } from 'remotion';
import { FilmDef, Word } from '../../types';
import { Film } from './film';
import { lightScale } from './index';

const SHORT = new Set(['في', 'مع', 'ما', 'من', 'دي', 'على', 'بس', 'وهو', 'تحت', 'يا', 'عن']);
function captionAt(ws: Word[], t: number, lead: number) {
  const gs: { s: number; e: number; text: string }[] = [];
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i];
    const n = ws[i + 1];
    if (SHORT.has(w.w) && n && n.s - w.e < 0.3) {
      gs.push({ s: w.s, e: n.e, text: `${w.w} ${n.w}` });
      i++;
    } else gs.push({ s: w.s, e: w.e, text: w.w });
  }
  let shown = '';
  for (let i = 0; i < gs.length; i++) {
    const on = gs[i].s - lead;
    const off = i + 1 < gs.length ? Math.max(gs[i + 1].s - lead, gs[i].e) : gs[i].e + 0.6;
    if (t >= on && t < off) shown = gs[i].text;
  }
  return shown;
}

let times: number[] = [];
try {
  const p = getInputProps() as { times?: number[] };
  times = p.times ?? [];
} catch {
  times = [];
}

export const lightScaleStills: FilmDef = {
  id: 'LightScaleStills',
  duration: Math.max(1, times.length) / 30,
  words: times.map((T, i) => ({ w: captionAt(lightScale.words, T, 0.05) || ' ', s: i / 30, e: (i + 1) / 30 - 0.001, p: '' })),
  captions: { ...lightScale.captions, lead: 0, joinShort: false },
  create: (canvas, o) => {
    const f = Film.create(canvas, o);
    return { frame: (t, fps, q) => f.frame(times[Math.round(t * fps)] ?? 0, fps, q), dispose: () => f.dispose() };
  },
};
