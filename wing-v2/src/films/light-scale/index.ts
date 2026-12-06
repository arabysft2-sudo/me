import { FilmDef, Word } from '../../types';
import { DURATION, Film } from './film';
import words from './words.json';

export const lightScale: FilmDef = {
  id: 'LightScale',
  duration: DURATION,
  words: words as Word[],
  voice: 'light-scale/mix.wav',
  captions: { words: 1, joinShort: true, y: 0.7, lead: 0.05, font: 'Cairo', weight: 900, size: 104, color: '#FFFFFF', stroke: 7, strokeColor: '#0a0808', shadow: '0px 3px 6px rgba(0,0,0,0.45)', dir: 'rtl' },
  create: (canvas, o) => Film.create(canvas, o),
};
