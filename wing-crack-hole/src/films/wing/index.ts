import { FilmDef, Word } from '../../types';
import { DURATION, Film, W } from './film';
import words from './words.json';

const words_ = words as Word[];

export const wing: FilmDef = {
  id: 'Wing',
  duration: DURATION,
  words: words_,
  voice: 'wing/voice.wav',
  // Speed lines on the two big impact beats: wing snap & chief's red-faced steam shock
  bursts: [
    { a: W.snapped, b: W.snapped + 0.9, cx: 0.5, cy: 0.44 },
    { a: W.redFace + 0.2, b: W.redFace + 1.2, cx: 0.5, cy: 0.4 },
  ],
  // Channel-shorts-style Arabic captions: bold geometric Arabic font, white, thin black outline, 70.4% down, 1-2 words
  captions: {
    words: 2,
    minHold: 0.55,
    y: 0.704,
    lead: 0.1,
    font: 'ArabicCap',
    weight: 900,
    size: 100,
    color: '#FCFCFA',
    stroke: 7,
    strokeColor: '#080606',
    shadow: '0px 4px 8px rgba(0,0,0,0.55)',
  },
  create: (canvas, o) => Film.create(canvas, o),
};
