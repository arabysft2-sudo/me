// The Abilene Paradox: an Arabic Short in the house style (flat cartoon cast in painted 3D sets, a flying camera,
// one-word captions). Araby's own narration, 64.59 s.
import { FilmDef, Word } from '../../types';
import { DURATION, Film } from './film';
import words from './words.json';

export const abilene: FilmDef = {
  id: 'Abilene',
  duration: DURATION,
  words: words as Word[],
  voice: 'abilene/voice.wav',
  captions: { words: 1, joinShort: true, y: 0.7, lead: 0.08, font: 'Cairo', weight: 900, size: 104, color: '#FFFFFF', stroke: 7, strokeColor: '#0a0808', shadow: '0px 3px 6px rgba(0,0,0,0.45)', dir: 'rtl' },
  create: (canvas, o) => Film.create(canvas, o, 'day'),
};
