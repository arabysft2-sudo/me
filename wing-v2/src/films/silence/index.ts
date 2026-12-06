// The Silence Seller (بياع الهدوء): Araby's narration (Egyptian Arabic), 51.27 s, voice + light synthesised effects (no music).
import { FilmDef, Word } from '../../types';
import { DURATION, Film } from './film';
import words from './words.json';

export const silence: FilmDef = {
  id: 'Silence',
  duration: DURATION,
  words: words as Word[],
  voice: 'silence/mix.wav',
  captions: { words: 1, joinShort: true, y: 0.7, lead: 0.05, font: 'Cairo', weight: 900, size: 104, color: '#FFFFFF', stroke: 7, strokeColor: '#0a0808', shadow: '0px 3px 6px rgba(0,0,0,0.45)', dir: 'rtl' },
  create: (canvas, o) => Film.create(canvas, o),
};
