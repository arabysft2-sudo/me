// Wing v2: the round crack-stop hole. Araby's narration (Egyptian Arabic), 63.11 s, voice only (no music).
import { FilmDef, Word } from '../../types';
import { DURATION, Film } from './film';
import words from './words.json';

/** the captions' words: numbers as digits (40 ألف -> 40,000; بمليون -> 1,000,000), timed on the voice's own words */
function captionWords(ws: Word[]): Word[] {
  const out: Word[] = [];
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i];
    if (w.w === '40' && ws[i + 1]?.w === 'ألف') {
      out.push({ ...w, w: '40,000', e: ws[i + 1].e });
      i++;
      continue;
    }
    if (w.w === 'بمليون') {
      out.push({ ...w, w: '1,000,000' });
      continue;
    }
    out.push(w);
  }
  return out;
}

export const wing2: FilmDef = {
  id: 'Wing2',
  duration: DURATION,
  words: captionWords(words as Word[]),
  voice: 'wing2/mix.wav',
  captions: { words: 1, joinShort: true, y: 0.7, lead: 0.05, font: 'Cairo', weight: 900, size: 104, color: '#FFFFFF', stroke: 7, strokeColor: '#0a0808', shadow: '0px 3px 6px rgba(0,0,0,0.45)', dir: 'rtl' },
  create: (canvas, o) => Film.create(canvas, o, 'day'),
};
