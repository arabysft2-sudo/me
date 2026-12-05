// The scene DSL the factory renders: what pipeline/prepare.py writes to src/job.json after the rules pass
// (pipeline/enforce.py). Every value here is already validated and from vocab.json; the renderer still falls back
// safely on anything unexpected, so a bad job draws a plain shot instead of crashing a 20-slice render.
import { Word } from '../types';

export interface CastDef {
  id: string;
  body: string; // costume colour
  hat: string;
  hat_color: string;
  hair?: string;
  shirt?: string;
  mustache?: boolean;
  glasses?: boolean;
  belly?: number;
  height?: number;
  blush?: boolean;
  apron?: string;
  scarf?: string;
  dress?: string;
}

export interface CharInShot {
  id: string;
  slot: string;
  expression: string;
  pose: string;
  facing?: string;
  flush?: boolean; // face turns red (anger)
  steam?: boolean; // steam puffs from the head
  talk?: boolean; // lip sync while words are spoken in the shot
  sweat?: boolean;
}

export interface PropInShot {
  type: string;
  slot: string;
  color?: string;
  label?: string; // text painted on the prop (a crate's stencil, a bag's $)
  scale?: number;
  action?: string;
}

export interface SignDef {
  text: string;
  kind: string;
  slot: string;
}

export interface SfxCue {
  tag: string;
  at?: number; // seconds after the shot's start
}

export interface ShotDef {
  start: number;
  end: number;
  text?: string;
  camera: string;
  set: string;
  time?: string;
  focus: string; // char:<id> | prop:<index> | sign | number | set
  characters: CharInShot[];
  props: PropInShot[];
  sign?: SignDef | null;
  number?: string | null;
  fx: string[];
  sfx: (string | SfxCue)[];
  transition: string;
}

export interface JobDef {
  version: number;
  id: string;
  title?: string;
  duration: number;
  frames: number;
  words: Word[]; // the caption words (digits already), seconds
  cast: CastDef[];
  shots: ShotDef[];
}
