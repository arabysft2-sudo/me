// The one film of this project: whatever job src/job.json holds (written by pipeline/prepare.py).
import { Burst, FilmDef, Word } from '../types';
import { JobDef } from '../factory/dsl';
import { FactoryFilm } from '../factory/film';
import jobJson from '../job.json';

const job = jobJson as unknown as JobDef;

const bursts: Burst[] = job.shots
  .filter((s) => s.fx.includes('speedlines'))
  .map((s) => ({ a: s.start, b: Math.min(s.end, s.start + 0.8), cx: 0.5, cy: 0.42 }));

export const short: FilmDef = {
  id: 'Short',
  duration: job.frames / 30,
  words: job.words as Word[],
  bursts,
  voice: 'job/mix.wav',
  captions: { words: 1, joinShort: true, y: 0.7, lead: 0.05, font: 'Cairo', weight: 900, size: 104, color: '#FFFFFF', stroke: 7, strokeColor: '#0a0808', shadow: '0px 3px 6px rgba(0,0,0,0.45)', dir: 'rtl' },
  create: (canvas, o) => {
    const f = FactoryFilm.create(canvas, o, job);
    return { frame: (t: number) => f.frame(t), dispose: () => f.dispose() };
  },
};

export const FILMS: FilmDef[] = [short];
