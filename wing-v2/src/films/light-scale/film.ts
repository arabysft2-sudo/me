import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { BEAN_SPECS, BeanActor, BeanPose, BeanRole, beanLathe, clay } from '../../engine/beanCast';
import { Sky } from '../../engine/sky';
import { easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { EnvKind, Look, skyLight } from '../wing2/looks';
import { buildTown, CART_POS, GROCER_POS, OVEN_POS, PILE_POS, SCALE_POS, SUN_DIR, Town } from './world';
import words from './words.json';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const D = 9 / 30;
export const DURATION = 57.26; // floor(57.26 * 30) = 1717 frames

export interface Cam { pos: THREE.Vector3; tgt: THREE.Vector3; fov?: number; roll?: number }
type Place = 'town' | 'clock';
export interface Shot {
  id: string;
  a: number;
  b: number;
  dissolve?: boolean;
  look: Look;
  set: Place;
  cam: (t: number) => Cam;
  act?: (t: number, f: Film) => void;
  hand?: number;
  aperture?: number;
}

const WORDS = words as Word[];
const T = (i: number) => {
  const w = WORDS[i];
  if (!w) throw new Error(`light-scale: no word #${i}`);
  return w.s;
};

const W = {
  start: 0,
  makram: T(4),
  scaleWord: T(8),
  k10: T(14),
  price10: T(19),
  shawky: T(22),
  magic: T(28),
  saidHim: T(35),
  climbed: T(43),
  sudden: T(49),
  crazy: T(57),
  azmy: T(60),
  queue: T(65),
  n100: T(69),
  n1000: T(71),
  rich: T(74),
  loly: T(81),
  clock3: T(88),
  everyCust: T(91),
  stepsHeel: T(96),
  lolyRan: T(105),
  revealed: T(110),
  idea: T(114),
  whenPress: T(123),
  lifts: T(127),
  broken: T(135),
  farahat: T(138),
  turned: T(142),
  fled: T(144),
  after: T(149),
  village: T(151),
  appear2: T(156),
  scale2: T(161),
  k10_2: T(164),
  end: DURATION,
};

function talk(t: number, i0: number, i1: number) {
  for (let i = i0; i <= i1; i++) {
    const x = WORDS[i];
    if (!x || t < x.s - 0.02 || t >= x.e) continue;
    const k = Math.floor((t - x.s) * 14);
    const h = Math.abs(Math.sin(k * 12.9898 + x.s * 78.233) * 43758.5453) % 1;
    return 0.35 + 0.65 * h;
  }
  return 0;
}
const shoutK = (t: number, ph = 0) => 0.65 + 0.35 * Math.abs(Math.sin(t * 13 + ph));

const DAYL: Look = {
  hemiSky: '#dff0fb', hemiGround: '#b89a70', hemi: 1.15, envKind: 'day', env: 0.9,
  key: 3.0, keyColor: '#fff1d6', keyDir: SUN_DIR,
  fog: '#c4e2f2', fogDensity: 0.0055, clear: '#c4e2f2', tint: [1, 1, 1],
  ink: 0.5, bloom: 0.14, bloomThreshold: 1.2,
  grade: { exposure: 1.02, lift: 0.04, gain: 1.0, sat: 1.2, contrast: 1.05, warm: 0.01 },
  shadow: [0, 0, 12],
  sky: { top: '#1f78d8', horizon: '#b8e2f6', bottom: '#c4e2f2', clouds: 0.4, cloudCol: '#ffffff', stars: 0, moon: 0, bands: 0 },
  lamp: 0,
};
const day = (cx: number, cz: number, half = 10): Look => ({ ...DAYL, shadow: [cx, cz, half] });

const SUNSETL: Look = {
  ...DAYL, hemiSky: '#f0b890', hemiGround: '#784c38', hemi: 0.95, key: 2.3, keyColor: '#ffc278',
  keyDir: V(0.35, 0.42, -0.84).normalize(), fog: '#d89068', fogDensity: 0.006, clear: '#d89068',
  grade: { exposure: 0.88, lift: 0.03, gain: 0.96, sat: 1.26, contrast: 1.06, warm: 0.05 },
  shadow: [0, 2, 12],
  sky: { top: '#142458', horizon: '#e87842', bottom: '#f5a862', clouds: 0.45, cloudCol: '#ffc088', stars: 0, moon: 0, bands: 0 },
};

type Who = BeanRole;
const WHO: Who[] = ['salesman', 'baker', 'grocer', 'girl', 'boss', 'townA', 'townB', 'townC', 'townD', 'kidA', 'kidB'];
const S = (w: Who) => BEAN_SPECS[w].scale ?? 1;
const eyeY = (w: Who) => 1.165 * S(w);
const headOf = (w: Who, feet: THREE.Vector3) => feet.clone().add(V(0, eyeY(w), 0));
const yawTo = (from: THREE.Vector3, to: THREE.Vector3) => Math.atan2(to.x - from.x, to.z - from.z);

const SALES_IN0 = V(1.3, 0, 5.2);
const SALES_BEHIND = V(SCALE_POS.x + 0.15, 0, SCALE_POS.z - 0.88);
const OPEN_CAM0: Cam = { pos: V(0.85, 2.25, 10.6), tgt: V(-0.1, 1.45, -6.0), fov: 46 };
const OPEN_CAM1: Cam = { pos: V(0.65, 2.05, 8.9), tgt: V(-0.1, 1.45, -6.0), fov: 46 };

function mv(t: number, a: number, b: number, p0: THREE.Vector3, p1: THREE.Vector3, ease = easeOutCubic) {
  return p0.clone().lerp(p1, ease(remap(t, a, b)));
}
function handheld(c: Cam, t: number, k = 1) {
  const d = c.pos.distanceTo(c.tgt);
  const a = 0.004 * k;
  const yaw = (noise1(t * 2.4, 21) + 0.6 * noise1(t * 5.5, 22)) * a;
  const pitch = (noise1(t * 2.2, 23) + 0.6 * noise1(t * 4.7, 24)) * a * 0.8;
  const fw = c.tgt.clone().sub(c.pos).normalize();
  const r = fw.clone().cross(V(0, 1, 0)).normalize();
  const u = r.clone().cross(fw).normalize();
  c.tgt = c.tgt.clone().addScaledVector(r, yaw * d).addScaledVector(u, pitch * d);
  return c;
}
function ecu(eye: THREE.Vector3, d: number, a: number, fov = 30, up = 0.02): Cam {
  const dd = d + 0.3;
  const h = 2 * d * Math.tan((fov * Math.PI) / 360);
  return { pos: eye.clone().add(V(Math.sin(a) * dd, up, Math.cos(a) * dd)), tgt: eye.clone().add(V(Math.sin(a) * 0.3, -h * 0.17, Math.cos(a) * 0.3)), fov };
}

function shots(): Shot[] {
  return [
    {
      id: '01 wide: under leaning clock tower, Makram enters',
      a: W.start, b: W.makram, look: day(0, -4, 14), set: 'town', hand: 0,
      cam: (t) => ({ pos: OPEN_CAM0.pos.clone().lerp(OPEN_CAM1.pos, remap(t, W.start, W.makram) * 0.5), tgt: OPEN_CAM0.tgt.clone(), fov: 46 }),
      act: (t, f) => f.openingCrowd(t, 0),
    },
    {
      id: '02 low tilt up: Makram sets up the scale',
      a: W.makram, b: W.scaleWord, look: day(0.6, 2.0, 5), set: 'town',
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.makram, W.scaleWord));
        return { pos: V(lerp(1.5, 1.35, k), lerp(0.35, 0.5, k), lerp(4.2, 3.8, k)), tgt: V(0.55, lerp(0.6, 1.35, k), 1.6), fov: 48 };
      },
      act: (t, f) => {
        f.put('salesman', SALES_BEHIND, 0.15, { expr: 'smug', arms: 'hips', tilt: 0.04 * Math.sin(t * 3) });
        f.fillAt(SALES_BEHIND.clone().add(V(0.6, 1.6, 1.5)), 3.5, '#fff5e4');
      },
    },
    {
      id: '03 push-in: wooden scale hero prop',
      a: W.scaleWord, b: W.k10, look: day(0.5, 1.4, 4), set: 'town', aperture: 0.05,
      cam: (t) => ({ pos: mv(t, W.scaleWord, W.k10, V(1.35, 1.35, 3.2), V(0.95, 1.05, 2.55)), tgt: SCALE_POS.clone().add(V(0, 0.35, 0)), fov: 38 }),
      act: (t, f) => {
        f.put('salesman', SALES_BEHIND, 0, { expr: 'smug', arms: 'hips' });
      },
    },
    {
      id: '04 macro: -10 kg in 5 sec dial',
      a: W.k10, b: W.price10, look: day(0.5, 1.2, 3), set: 'town', aperture: 0.04,
      cam: (t) => ({ pos: mv(t, W.k10, W.price10, V(SCALE_POS.x - 0.28, 1.05, SCALE_POS.z + 1.32), V(SCALE_POS.x - 0.31, 1.02, SCALE_POS.z + 1.15)), tgt: V(SCALE_POS.x - 0.32, 0.92, SCALE_POS.z + 0.29), fov: 35 }),
      act: (t, f) => {
        f.setScale(0, lerp(0, 1.15, easeOutCubic(remap(t, W.k10, W.price10))), 0, 0);
      },
    },
    {
      id: '05 macro: 10 qirsh foly price sign',
      a: W.price10, b: W.shawky, look: day(1.5, 0.8, 3), set: 'town', aperture: 0.04,
      cam: (t) => ({ pos: mv(t, W.price10, W.shawky, V(CART_POS.x - 0.08, 1.12, CART_POS.z + 1.85), V(CART_POS.x - 0.08, 1.08, CART_POS.z + 1.65)), tgt: V(CART_POS.x - 0.08, 0.88, CART_POS.z + 0.25), fov: 36 }),
      act: (t, f) => {
        f.put('salesman', SALES_BEHIND, 0.2, { expr: 'smug', arms: 'hips' });
      },
    },
    {
      id: '06 push-in: Shawky laughs at his stand',
      a: W.shawky, b: W.magic, look: day(1.5, -1.5, 5), set: 'town',
      cam: (t) => ({ pos: mv(t, W.shawky, W.magic, V(0.3, 1.5, 0.8), V(0.55, 1.45, 0.25)), tgt: headOf('grocer', V(GROCER_POS.x - 0.65, 0, GROCER_POS.z)).add(V(0, -0.15, 0)), fov: 42 }),
      act: (t, f) => {
        const gp = V(GROCER_POS.x - 0.65, 0, GROCER_POS.z);
        f.put('grocer', gp, -1.2, { expr: 'happy', mouth: 'grin', talk: shoutK(t, 1), arms: 'point', hand: 'L', bob: 0.04 * Math.abs(Math.sin(t * 12)) });
        f.rings(f.mouthOf('grocer'), t, 0.55, 0.32, 1);
      },
    },
    {
      id: '07 ecu: Shawky calls him a con man',
      a: W.magic, b: W.saidHim, look: day(1.5, -1.5, 4), set: 'town',
      cam: (t) => ecu(headOf('grocer', V(GROCER_POS.x - 0.65, 0, GROCER_POS.z)), lerp(1.9, 1.65, remap(t, W.magic, W.saidHim)), -1.1, 32),
      act: (t, f) => {
        const gp = V(GROCER_POS.x - 0.65, 0, GROCER_POS.z);
        f.put('grocer', gp, -1.2, { expr: 'angry', talk: talk(t, 28, 34), arms: 'hips' });
        f.rings(f.mouthOf('grocer'), t, 0.5, 0.85, 2);
      },
    },
    {
      id: '08 ots: Makram challenges him to step up',
      a: W.saidHim, b: W.climbed, look: day(0.5, 1.2, 5), set: 'town',
      cam: (t) => ({ pos: mv(t, W.saidHim, W.climbed, V(-0.65, 1.75, 3.6), V(-0.55, 1.7, 3.2)), tgt: headOf('salesman', SALES_BEHIND).add(V(0, -0.2, 0)), fov: 40 }),
      act: (t, f) => {
        f.put('salesman', SALES_BEHIND, 0.1, { expr: 'smug', talk: talk(t, 35, 42), arms: 'point', hand: 'R' });
        f.fillAt(SALES_BEHIND.clone().add(V(0.5, 1.5, 1.4)), 4.0, '#fff5e4');
        f.put('townA', V(-1.2, 0, 2.2), 0.9, { expr: 'neutral', look: [0.2, 0] });
      },
    },
    {
      id: '09 wide: Shawky steps onto the scale angry',
      a: W.climbed, b: W.sudden, look: day(0.5, 1.4, 5), set: 'town',
      cam: (t) => ({ pos: mv(t, W.climbed, W.sudden, V(-0.9, 1.65, 4.4), V(-0.75, 1.55, 4.0)), tgt: SCALE_POS.clone().add(V(0, 0.95, 0)), fov: 46 }),
      act: (t, f) => {
        const k = easeOutCubic(remap(t, W.climbed, W.climbed + 0.5));
        f.put('grocer', SCALE_POS.clone().add(V(0, lerp(0, 0.37, k), 0)), 0.1, { expr: 'angry', arms: 'hips' });
        f.put('salesman', SALES_BEHIND, 0, { expr: 'smug', arms: 'hips' });
        f.put('townB', V(-1.6, 0, 1.8), 1.0, { expr: 'neutral' });
      },
    },
    {
      id: '10 macro: needle drops -10 kg in 5 sec',
      a: W.sudden, b: W.crazy, look: day(0.5, 1.2, 3), set: 'town', aperture: 0.04,
      cam: (t) => ({ pos: mv(t, W.sudden, W.crazy, V(SCALE_POS.x - 0.25, 1.06, SCALE_POS.z + 1.35), V(SCALE_POS.x - 0.31, 1.02, SCALE_POS.z + 1.15)), tgt: V(SCALE_POS.x - 0.32, 0.92, SCALE_POS.z + 0.29), fov: 35 }),
      act: (t, f) => {
        const k = easeOutCubic(remap(t, W.sudden + 0.3, W.crazy - 0.3));
        f.setScale(0.03 * k, lerp(0.2, 1.35, k), 0.02 * k, 0);
        f.put('grocer', SCALE_POS.clone().add(V(0, 0.37 + 0.03 * k, 0)), 0.1, { expr: k > 0.4 ? 'shocked' : 'angry', arms: 'down' });
      },
    },
    {
      id: '11 wide: the whole town goes crazy',
      a: W.crazy, b: W.azmy, look: day(0, 1.5, 7), set: 'town',
      cam: (t) => ({ pos: mv(t, W.crazy, W.azmy, V(0.3, 1.75, 6.2), V(0.4, 1.65, 5.7)), tgt: SCALE_POS.clone().add(V(0, 0.9, 0)), fov: 50 }),
      act: (t, f) => {
        f.put('grocer', SCALE_POS.clone().add(V(0, 0.37, 0)), 0.1, { expr: 'shocked', arms: 'up' });
        f.put('salesman', SALES_BEHIND, 0, { expr: 'happy', arms: 'hips' });
        const ppl: [Who, THREE.Vector3, number][] = [['townA', V(-1.0, 0, 2.4), 0.7], ['townB', V(-0.3, 0, 2.7), 0.3], ['townC', V(1.3, 0, 2.2), -0.6], ['kidA', V(-1.4, 0, 1.6), 0.8], ['kidB', V(1.1, 0, 2.9), -0.5]];
        ppl.forEach(([w, p, yaw], i) => f.put(w, p, yaw, { expr: 'shocked', mouth: 'o', arms: 'up', hop: 0.06 * Math.abs(Math.sin(t * 11 + i)) }));
      },
    },
    {
      id: '12 push-in: Eng Azmy and Am Farahat in front of queue',
      a: W.azmy, b: W.queue, look: day(0, 2, 6), set: 'town',
      cam: (t) => ({ pos: mv(t, W.azmy, W.queue, V(-1.1, 1.7, 5.2), V(-0.85, 1.6, 4.7)), tgt: V(0.2, 1.05, 2.2), fov: 44 }),
      act: (t, f) => f.queue(t, true),
    },
    {
      id: '13 crane up: queue to end of street (+ Basbousa)',
      a: W.queue, b: W.n100, look: day(0, -10, 18), set: 'town',
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.queue, W.n100));
        return { pos: V(lerp(-0.9, 0.5, k), lerp(1.6, 5.8, k), lerp(6.2, 7.2, k)), tgt: V(0, lerp(0.9, 0.3, k), lerp(-2, -16, k)), fov: 48 };
      },
      act: (t, f) => {
        f.queue(t, false);
        f.town.basbousa.visible = true;
      },
    },
    {
      id: '14 macro: counter 100 -> 1000 qirsh foly',
      a: W.n100, b: W.rich, look: day(1.5, 0.8, 3), set: 'town', aperture: 0.04,
      cam: (t) => ({ pos: mv(t, W.n100, W.rich, V(CART_POS.x - 0.12, 0.72, CART_POS.z + 1.65), V(CART_POS.x - 0.1, 0.68, CART_POS.z + 1.38)), tgt: V(CART_POS.x - 0.1, 0.42, CART_POS.z + 0.35), fov: 32 }),
      act: (t, f) => {
        f.counterShow(t >= W.n1000 - 0.03 ? 1 : 0, t - W.n1000);
      },
    },
    {
      id: '15 low tilt up: Makram richest on gold coin pile',
      a: W.rich, b: W.loly, look: day(-0.9, 2.2, 6), set: 'town',
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.rich, W.loly));
        return { pos: V(lerp(0.2, 0.05, k), lerp(0.28, 0.42, k), lerp(5.2, 4.9, k)), tgt: V(PILE_POS.x, lerp(0.9, 1.75, k), PILE_POS.z), fov: 50 };
      },
      act: (t, f) => {
        f.town.pile.visible = true;
        f.put('salesman', PILE_POS.clone().add(V(0, 0.66, 0)), 0.1, { expr: 'smug', arms: 'hips', tilt: 0.04 * Math.sin(t * 2) });
        f.glints(PILE_POS.clone().add(V(0, 0.4, 0.9)), t);
      },
    },
    {
      id: '16 ecu: Loly notices something strange',
      a: W.loly, b: W.clock3, look: day(-1.2, 2.5, 4), set: 'town',
      cam: (t) => ecu(headOf('girl', V(-1.2, 0, 2.5)), lerp(1.85, 1.55, remap(t, W.loly, W.clock3)), 0.25, 30),
      act: (t, f) => {
        f.put('girl', V(-1.2, 0, 2.5), 0.3, { expr: 'worried', tilt: 0.12, look: [0.35, -0.1] });
      },
    },
    {
      id: '17 macro: clock at 3:00 PM',
      a: W.clock3, b: W.everyCust, look: day(-40, 0, 4), set: 'clock', aperture: 0.04,
      cam: (t) => ({ pos: mv(t, W.clock3, W.everyCust, V(-40, 2.15, 1.65), V(-40, 2.12, 1.38)), tgt: V(-40, 1.9, 0), fov: 32 }),
      act: () => {},
    },
    {
      id: '18 wide side: customer steps onto scale',
      a: W.everyCust, b: W.stepsHeel, look: day(0.5, 1.4, 5), set: 'town',
      cam: (t) => ({ pos: mv(t, W.everyCust, W.stepsHeel, V(-1.8, 1.35, 1.8), V(-1.6, 1.15, 0.5)), tgt: SCALE_POS.clone().add(V(0, 0.7, 0)), fov: 46 }),
      act: (t, f) => {
        f.put('townC', SCALE_POS.clone().add(V(0, 0.37, 0)), 0, { expr: 'neutral', arms: 'down' });
        f.put('salesman', SALES_BEHIND, 0, { expr: 'smug', arms: 'hips' });
      },
    },
    {
      id: '19 macro low: gold shoe heel presses rear pedal',
      a: W.stepsHeel, b: W.lolyRan, look: day(0.5, 0.8, 3), set: 'town', aperture: 0.04,
      cam: (t) => ({ pos: mv(t, W.stepsHeel, W.lolyRan, V(SCALE_POS.x + 1.05, 0.42, SCALE_POS.z - 0.85), V(SCALE_POS.x + 0.85, 0.32, SCALE_POS.z - 0.72)), tgt: SCALE_POS.clone().add(V(0.12, 0.14, -0.46)), fov: 34 }),
      act: (t, f) => {
        const k = smoothstep(W.stepsHeel + 0.2, W.stepsHeel + 0.7, t);
        f.setScale(0.03 * k, 1.2 * k, 0.03 * k, 0);
        f.put('salesman', SALES_BEHIND.clone().add(V(0, 0, 0.12)), 0, { expr: 'smug', arms: 'hips', lean: 0.05 });
        f.put('townC', SCALE_POS.clone().add(V(0, 0.37 + 0.03 * k, 0)), 0, { expr: 'happy' });
        f.fillAt(SCALE_POS.clone().add(V(0.7, 0.55, -0.8)), 4.5, '#fff5e4');
      },
    },
    {
      id: '20 ground track: Loly runs and pushes side panel',
      a: W.lolyRan, b: W.revealed, look: day(0.5, 1.5, 5), set: 'town',
      cam: (t) => {
        const gx = lerp(-1.8, -0.25, easeOutCubic(remap(t, W.lolyRan, W.revealed)));
        return { pos: V(gx + 1.6, 0.85, 3.2), tgt: V(gx + 0.35, 0.55, SCALE_POS.z), fov: 46 };
      },
      act: (t, f) => {
        const k = easeOutCubic(remap(t, W.lolyRan, W.revealed));
        const gx = lerp(-1.8, -0.15, k);
        f.put('girl', V(gx, 0, SCALE_POS.z + 0.35), 1.3, { expr: 'angry', walk: k * 4, lean: 0.16, arms: 'point', hand: 'R' });
        f.put('salesman', SALES_BEHIND, 0, { expr: 'shocked', arms: 'down' });
      },
    },
    {
      id: '21 wide: side panel swings open, crowd gasps',
      a: W.revealed, b: W.idea, look: day(0.5, 1.4, 6), set: 'town',
      cam: (t) => ({ pos: mv(t, W.revealed, W.idea, V(1.9, 1.35, 3.6), V(1.65, 1.15, 3.1)), tgt: SCALE_POS.clone().add(V(0, 0.45, 0)), fov: 44 }),
      act: (t, f) => {
        const openK = easeOutCubic(remap(t, W.revealed, W.revealed + 0.4));
        f.setScale(0.02, 0.9, 0.02, openK);
        f.put('girl', V(-0.15, 0, SCALE_POS.z + 0.55), 0.7, { expr: 'smug', arms: 'point', hand: 'R' });
        f.put('salesman', SALES_BEHIND, 0, { expr: 'shocked', arms: 'down' });
        f.put('baker', V(-1.1, 0, 2.2), 0.8, { expr: 'shocked', mouth: 'o' });
        f.put('boss', V(-0.6, 0, 2.7), 0.5, { expr: 'shocked', mouth: 'o' });
      },
    },
    {
      id: '22 macro cutaway: hidden lever and brass bolt inside',
      a: W.idea, b: W.whenPress, look: day(0.5, 1.4, 3), set: 'town', aperture: 0.04,
      cam: (t) => ({ pos: mv(t, W.idea, W.whenPress, V(SCALE_POS.x + 1.15, 0.42, SCALE_POS.z + 0.35), V(SCALE_POS.x + 0.92, 0.32, SCALE_POS.z + 0.15)), tgt: SCALE_POS.clone().add(V(0.1, 0.12, -0.12)), fov: 32 }),
      act: (t, f) => {
        f.setScale(0.01, 0.4, 0.01, 1);
        f.fillAt(SCALE_POS.clone().add(V(0.95, 0.45, 0.25)), 5.0, '#fff5e4');
      },
    },
    {
      id: '23 macro: heel presses down, lever pivots',
      a: W.whenPress, b: W.lifts, look: day(0.5, 1.2, 3), set: 'town', aperture: 0.04,
      cam: (t) => ({ pos: V(SCALE_POS.x + 0.95, 0.3, SCALE_POS.z - 0.35), tgt: SCALE_POS.clone().add(V(0.12, 0.14, -0.32)), fov: 34 }),
      act: (t, f) => {
        const k = easeInOutSine(remap(t, W.whenPress, W.lifts));
        f.setScale(0.035 * k, 1.25 * k, 0.035 * k, 1);
        f.put('salesman', SALES_BEHIND.clone().add(V(0, 0, 0.12)), 0, { expr: 'smug' });
      },
    },
    {
      id: '24 push-in: platform lifts up and needle drops -10',
      a: W.lifts, b: W.broken, look: day(0.5, 1.4, 4), set: 'town',
      cam: (t) => ({ pos: mv(t, W.lifts, W.broken, V(SCALE_POS.x + 1.25, 0.72, SCALE_POS.z + 0.95), V(SCALE_POS.x + 1.05, 0.65, SCALE_POS.z + 0.75)), tgt: SCALE_POS.clone().add(V(0, 0.55, 0)), fov: 38 }),
      act: (t, f) => {
        const k = easeInOutSine(remap(t, W.lifts, W.broken));
        f.setScale(0.045 * k, 1.35 * k, 0.04 * k, 1);
      },
    },
    {
      id: '25 macro: loose broken spring inside scale',
      a: W.broken, b: W.farahat, look: day(0.5, 1.4, 3), set: 'town', aperture: 0.03,
      cam: (t) => ({ pos: mv(t, W.broken, W.farahat, V(SCALE_POS.x + 0.85, 0.35, SCALE_POS.z + 0.35), V(SCALE_POS.x + 0.7, 0.28, SCALE_POS.z + 0.25)), tgt: SCALE_POS.clone().add(V(-0.12, 0.14, 0.05)), fov: 30 }),
      act: (t, f) => {
        f.setScale(0, 0, 0, 1);
        f.town.scale.spring.rotation.z = 0.2 + 0.35 * Math.sin(t * 24);
      },
    },
    {
      id: '26 wide: Am Farahat points angrily',
      a: W.farahat, b: W.turned, look: day(0, 1, 7), set: 'town',
      cam: (t) => ({ pos: mv(t, W.farahat, W.turned, V(0.8, 1.75, 4.8), V(0.7, 1.65, 4.4)), tgt: V(-0.4, 1.05, 1.2), fov: 46 }),
      act: (t, f) => {
        f.put('baker', V(-0.9, 0, 1.6), 1.0, { expr: 'angry', arms: 'point', hand: 'R', talk: shoutK(t, 0) });
        f.put('boss', V(-1.3, 0, 2.4), 0.9, { expr: 'angry', arms: 'hips' });
        f.put('grocer', V(-0.2, 0, 2.6), 0.4, { expr: 'angry', arms: 'up' });
        f.put('salesman', SALES_BEHIND, 0, { expr: 'shocked', arms: 'carry' });
      },
    },
    {
      id: '27 wide: whole town turns on Makram',
      a: W.turned, b: W.fled, look: day(0, 1, 7), set: 'town',
      cam: (t) => ({ pos: mv(t, W.turned, W.fled, V(0.5, 1.85, 5.2), V(0.4, 1.75, 4.8)), tgt: V(0.2, 1.05, 0.8), fov: 48 }),
      act: (t, f) => {
        const ppl: [Who, THREE.Vector3][] = [['baker', V(-0.7, 0, 1.4)], ['boss', V(-1.1, 0, 2.2)], ['grocer', V(0.0, 0, 2.4)], ['townA', V(1.1, 0, 2.0)], ['townB', V(-0.3, 0, 2.9)]];
        ppl.forEach(([w, p], i) => {
          f.put(w, p, yawTo(p, SALES_BEHIND), { expr: 'angry', arms: i % 2 ? 'point' : 'up', hand: 'R', hop: 0.03 * Math.abs(Math.sin(t * 10 + i)) });
          if (i < 2) f.rings(f.mouthOf(w), t, 0.5, 0.35, i);
        });
        f.put('salesman', SALES_BEHIND, 0, { expr: 'shocked', arms: 'down', squash: 1.05 });
      },
    },
    {
      id: '28 ground track: Makram flees before sunset',
      a: W.fled, b: W.after, look: SUNSETL, set: 'town',
      cam: (t) => {
        const z = lerp(-1.5, -9.5, remap(t, W.fled, W.after));
        return { pos: V(0.65, 0.75, z + 3.6), tgt: V(0.0, 1.4, z - 6.0), fov: 50 };
      },
      act: (t, f) => {
        const z = lerp(-1.5, -9.5, remap(t, W.fled, W.after));
        f.put('salesman', V(0.1, 0, z), Math.PI + 0.1, { expr: 'shocked', arms: 'hips', walk: (t - W.fled) * 3.8, lean: 0.22 });
      },
    },
    {
      id: '29 wide dissolve: a week later',
      a: W.after, b: W.village, dissolve: true, look: SUNSETL, set: 'town',
      cam: (t) => ({ pos: mv(t, W.after, W.village, V(0.2, 6.2, 12.0), V(0.3, 5.2, 11.2)), tgt: V(0, 1.4, -14), fov: 46 }),
      act: (t, f) => {
        f.palette(1);
        f.openingCrowd(t, 1, true);
      },
    },
    {
      id: '30 crane down: fishing village by the sea',
      a: W.village, b: W.appear2, look: SUNSETL, set: 'town',
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.village, W.appear2));
        return { pos: V(lerp(0.3, 0.85, k), lerp(5.2, 2.25, k), lerp(11.2, 10.6, k)), tgt: V(-0.1, 1.45, -6.0), fov: 46 };
      },
      act: (t, f) => {
        f.palette(1);
        f.openingCrowd(t, 1, false);
      },
    },
    {
      id: '31 push-in: Makram appears in fishing village',
      a: W.appear2, b: W.scale2, look: SUNSETL, set: 'town', hand: 0,
      cam: (t) => ({ pos: OPEN_CAM0.pos.clone().lerp(OPEN_CAM1.pos, remap(t, W.appear2, W.end) * 0.5), tgt: OPEN_CAM0.tgt.clone(), fov: 46 }),
      act: (t, f) => {
        f.palette(1);
        f.openingCrowd(t, 1, false);
      },
    },
    {
      id: '32 push-in: sets up the wooden scale again',
      a: W.scale2, b: W.k10_2, look: SUNSETL, set: 'town', hand: 0,
      cam: (t) => ({ pos: OPEN_CAM0.pos.clone().lerp(OPEN_CAM1.pos, remap(t, W.appear2, W.end) * 0.5), tgt: OPEN_CAM0.tgt.clone(), fov: 46 }),
      act: (t, f) => {
        f.palette(1);
        f.openingCrowd(t, 1, false);
      },
    },
    {
      id: '33 loop hold: lose 10 kg in fishing village (Loop B)',
      a: W.k10_2, b: W.end, look: SUNSETL, set: 'town', hand: 0,
      cam: (t) => ({ pos: OPEN_CAM0.pos.clone().lerp(OPEN_CAM1.pos, remap(t, W.appear2, W.end) * 0.5), tgt: OPEN_CAM0.tgt.clone(), fov: 46 }),
      act: (t, f) => {
        f.palette(1);
        f.openingCrowd(t, 1, false);
      },
    },
  ];
}

function ringTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const c = cv.getContext('2d')!;
  c.lineCap = 'round';
  for (const [w, col] of [[20, 'rgba(30,20,40,0.85)'], [10, 'rgba(255,255,255,1)']] as [number, string][]) {
    c.lineWidth = w;
    c.strokeStyle = col;
    for (const [cx, a0, a1] of [[176, -0.42, 0.42], [80, Math.PI - 0.42, Math.PI + 0.42]] as [number, number, number][]) {
      c.beginPath();
      c.arc(cx, 128, 66, a0, a1);
      c.stroke();
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

class Extra {
  readonly root = new THREE.Group();
  readonly blob: THREE.Mesh;
  constructor(geo: THREE.BufferGeometry, color: string, readonly scale: number, blobTex: THREE.Texture) {
    const body = new THREE.Mesh(geo, clay(color));
    body.castShadow = true;
    body.receiveShadow = true;
    this.root.add(body);
    this.root.scale.setScalar(scale);
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(0.9 * scale, 0.9 * scale), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: 0.45, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.position.y = 0.005;
  }
  place(p: THREE.Vector3, yaw: number, bob = 0) {
    this.root.visible = this.blob.visible = true;
    this.root.position.set(p.x, p.y + bob, p.z);
    this.root.rotation.y = yaw;
    this.blob.position.set(p.x, 0.006, p.z);
  }
  hide() {
    this.root.visible = this.blob.visible = false;
  }
}

function blobTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(0,0,0,0.8)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Film {
  core: Core;
  scene = new THREE.Scene();
  sky = new Sky();
  hemi = new THREE.HemisphereLight();
  key = new THREE.DirectionalLight('#ffffff', 1);
  fog = new THREE.FogExp2('#000000', 0.01);
  env: Record<EnvKind, THREE.Texture>;
  readonly shots: Shot[];
  cast = {} as Record<Who, BeanActor>;
  extras: Extra[] = [];
  town: Town;
  private ringPool: THREE.Mesh[] = [];
  private ringUsed = 0;
  private glint: THREE.Mesh[] = [];
  private fill = new THREE.PointLight('#ffffff', 0, 8, 1.5);
  private placed = new Set<Who>();
  private curT = 0;
  private pal = 0;

  static create(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    return new Film(canvas, o);
  }

  private constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    this.core = new Core(canvas, o);
    this.shots = shots();
    this.env = skyLight(this.core.renderer);
    const s = this.scene;
    s.fog = this.fog;
    s.add(this.hemi, this.key, this.key.target, this.sky.mesh, this.fill);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0003;
    this.key.shadow.normalBias = 0.02;
    this.key.shadow.camera.near = 1;
    this.key.shadow.camera.far = 140;
    this.town = buildTown(s);

    for (const w of WHO) {
      const a = new BeanActor(BEAN_SPECS[w]);
      this.cast[w] = a;
      s.add(a.root, a.blob);
      a.hide();
    }
    const geo = beanLathe();
    const bt = blobTexture();
    const cols = ['#b5502f', '#1f8a7a', '#c98a1c', '#56739a', '#2453c8', '#e0338f'];
    for (let i = 0; i < 24; i++) {
      const e = new Extra(geo, cols[i % cols.length], 0.96, bt);
      s.add(e.root, e.blob);
      e.hide();
      this.extras.push(e);
    }

    const rt = ringTexture();
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: rt, transparent: true, depthWrite: false, fog: false }));
      m.layers.set(1);
      m.renderOrder = 10;
      s.add(m);
      this.ringPool.push(m);
    }
    const gl = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff6d0').multiplyScalar(3), transparent: true, depthWrite: false });
    for (let i = 0; i < 6; i++) {
      const sh = new THREE.Shape();
      for (let k = 0; k < 8; k++) {
        const r = k % 2 ? 0.012 : 0.07;
        const a = (k / 8) * Math.PI * 2;
        if (k === 0) sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), gl);
      m.layers.set(1);
      s.add(m);
      this.glint.push(m);
    }
    this.core.collect(s);
  }

  put(w: Who, p: THREE.Vector3, yaw: number, pose: BeanPose) {
    const a = this.cast[w];
    a.place(p.x, p.y, p.z, yaw);
    a.draw(this.alive(w, pose));
    this.placed.add(w);
  }
  private alive(w: Who, p: BeanPose): BeanPose {
    const t = this.curT;
    const ph = 1.37 * (WHO.indexOf(w) + 1);
    const bl = ((t + ph * 0.71) % 3.1 + 3.1) % 3.1 < 0.1 ? 1 : 0;
    return {
      ...p,
      bob: (p.bob ?? 0) + (p.walk === undefined ? 0.008 * Math.sin(t * 2.4 + ph) : 0),
      tilt: (p.tilt ?? 0) + 0.025 * Math.sin(t * 1.5 + ph),
      blink: Math.max(p.blink ?? 0, bl),
    };
  }
  mouthOf(w: Who) {
    const a = this.cast[w];
    const s = S(w);
    const fwd = V(Math.sin(a.root.rotation.y), 0, Math.cos(a.root.rotation.y));
    return a.root.position.clone().add(V(0, 1.08 * s, 0)).addScaledVector(fwd, 0.3 * s);
  }
  rings(p: THREE.Vector3, t: number, period: number, size: number, seed: number) {
    for (let k = 0; k < 3; k++) {
      if (this.ringUsed >= this.ringPool.length) return;
      const m = this.ringPool[this.ringUsed++];
      const age = (((t + seed * 0.37) / period + k / 3) % 1 + 1) % 1;
      m.visible = true;
      m.position.copy(p).add(V(0, -0.06, 0));
      m.lookAt(this.core.camera.position);
      m.scale.setScalar(size * (0.35 + 1.1 * age));
      (m.material as THREE.MeshBasicMaterial).opacity = Math.min(1, 1.6 * (1 - age)) * 0.95;
    }
  }
  glints(p: THREE.Vector3, t: number) {
    this.glint.forEach((g, i) => {
      const k = Math.max(0, Math.sin(t * 4 + i * 1.9));
      g.visible = true;
      g.position.copy(p).add(V(Math.sin(i * 2.3) * 0.8, Math.abs(Math.cos(i * 1.7)) * 0.4, Math.cos(i * 2.3) * 0.25));
      g.lookAt(this.core.camera.position);
      g.rotateZ(t * 1.2 + i);
      g.scale.setScalar(0.3 + 1.2 * k);
    });
  }
  fillAt(p: THREE.Vector3, intensity: number, color: string) {
    this.fill.position.copy(p);
    this.fill.intensity = intensity;
    this.fill.color.set(color);
  }
  palette(p: number) {
    this.pal = p;
  }
  setScale(platLift: number, needleRot: number, pedalDrop: number, doorOpen: number) {
    const sc = this.town.scale;
    sc.platform.position.y = 0.31 + platLift;
    sc.needle.rotation.z = needleRot;
    sc.rearPedal.position.y = 0.09 - pedalDrop;
    sc.lever.rotation.x = -pedalDrop * 4.5;
    sc.sideDoor.rotation.y = doorOpen * 1.75;
  }
  counterShow(i: number, since: number) {
    this.town.counter.visible = true;
    const m = this.town.counter.material as THREE.MeshStandardMaterial;
    if (m.map !== this.town.counterTex[i]) {
      m.map = this.town.counterTex[i];
      m.needsUpdate = true;
    }
    this.town.counter.scale.set(1, since >= 0 && since < 0.12 ? 0.4 + 5 * since : 1, 1);
  }
  openingCrowd(t0: number, town: number, far = false) {
    const t = town === 0 ? t0 : t0 - W.appear2;
    const ppl: [Who, THREE.Vector3, number][] = [
      ['townA', V(-1.0, 0, 2.8), 0.7],
      ['townB', V(-0.3, 0, 3.0), -0.6],
      ['grocer', V(1.3, 0, -1.6), -0.8],
      ['baker', V(-1.3, 0, -1.9), 0.5],
    ];
    ppl.forEach(([w, p, yaw], i) => {
      this.put(w, p, yaw, { expr: 'neutral', talk: i < 2 ? shoutK(t, i) * 0.4 : 0, arms: 'down', look: [0.2, 0] });
    });
    if (!far) {
      const sp = town === 0
        ? SALES_IN0.clone().lerp(V(0.9, 0, 4.6), remap(t0, 0, W.makram))
        : SALES_IN0.clone().lerp(V(0.9, 0, 4.6), remap(t0, W.appear2, W.end));
      this.put('salesman', sp, -0.45, { expr: 'smug', arms: 'hips', walk: t * 1.9, look: [0.2, 0.05] });
    }
  }
  queue(t: number, short = false) {
    const line = (i: number) => i === 0
      ? V(SCALE_POS.x - 0.1, 0, SCALE_POS.z + 1.25)
      : V(-0.75 + 0.2 * Math.sin(i * 1.3), 0, SCALE_POS.z + 0.75 - (i - 1) * 1.08);
    const front: Who[] = ['boss', 'baker', 'townA', 'townB', 'grocer', 'townC', 'townD', 'kidA', 'kidB'];
    front.forEach((w, i) => {
      const p = line(i);
      this.put(w, p, yawTo(p, SCALE_POS), { expr: i === 0 ? 'smug' : 'happy', arms: i === 0 ? 'hips' : 'down' });
    });
    if (!short) {
      this.extras.forEach((e, i) => {
        const p = line(i + front.length);
        e.place(p, yawTo(p, SCALE_POS) * 0.4, 0.01 * Math.sin(t * 2 + i));
      });
    }
    this.put('salesman', SALES_BEHIND, yawTo(SALES_BEHIND, line(0)), { expr: 'happy', arms: 'hips' });
  }

  private resetProps() {
    for (const r of this.ringPool) r.visible = false;
    for (const g of this.glint) g.visible = false;
    this.ringUsed = 0;
    this.fill.intensity = 0;
    this.town.pile.visible = false;
    this.town.basbousa.visible = false;
    this.town.scale.spring.rotation.set(0.4, 0.3, 0.2);
    this.setScale(0, 0, 0, 0);
    this.counterShow(0, -1);
    this.pal = 0;
    for (const e of this.extras) e.hide();
  }

  private applyPalette() {
    for (const h of this.town.houses) {
      h.wall.color.set(h.colors[this.pal]);
      h.shutters.color.set(h.shutterColors[this.pal]);
    }
    this.town.signs.visible = this.pal === 0;
    this.town.town1Only.visible = this.pal === 0;
    this.town.town2Group.visible = this.pal === 1;
  }

  private setLook(look: Look, cam: Cam, set: Place) {
    this.hemi.color.set(look.hemiSky);
    this.hemi.groundColor.set(look.hemiGround);
    this.hemi.intensity = look.hemi;
    this.scene.environment = this.env[look.envKind];
    this.scene.environmentIntensity = look.env;
    this.key.color.set(look.keyColor);
    this.key.intensity = look.key;
    const [cx, cz, half] = look.shadow;
    this.key.target.position.set(cx, 0, cz);
    this.key.position.set(cx, 0, cz).addScaledVector(look.keyDir, 60);
    const sc = this.key.shadow.camera;
    if (sc.right !== half) {
      sc.left = sc.bottom = -half;
      sc.right = sc.top = half;
      sc.updateProjectionMatrix();
    }
    this.fog.color.set(look.fog);
    this.fog.density = look.fogDensity;
    const u = this.sky.mat.uniforms;
    const k = look.sky;
    u.uTop.value.set(k.top);
    u.uHorizon.value.set(k.horizon);
    u.uBottom.value.set(k.bottom);
    u.uCloudCol.value.set(k.cloudCol);
    [u.uClouds.value, u.uStars.value, u.uMoon.value, u.uBands.value, u.uRanges.value] = [k.clouds, k.stars, k.moon, k.bands, 0];
    this.sky.mesh.position.copy(cam.pos);
    this.town.group.visible = set === 'town';
    this.town.clockMacro.visible = set === 'clock';
    this.applyPalette();
  }

  private aim(q: THREE.PerspectiveCamera, c: Cam) {
    q.fov = c.fov ?? 50;
    q.updateProjectionMatrix();
    q.position.copy(c.pos);
    q.up.set(0, 1, 0);
    q.lookAt(c.tgt);
    q.updateMatrixWorld();
  }

  private renderShot(shot: Shot, t: number, weight: number) {
    this.curT = t;
    this.placed.clear();
    this.resetProps();
    const cam = handheld(shot.cam(t), t, shot.hand ?? 1);
    this.aim(this.core.camera, cam);
    shot.act?.(t, this);
    for (const k of WHO) if (!this.placed.has(k)) this.cast[k].hide();
    this.setLook(shot.look, cam, shot.set);
    this.scene.updateMatrixWorld();
    this.core.view(this.scene, weight, {
      clear: new THREE.Color(shot.look.clear),
      ink: shot.look.ink,
      inkFar: 60,
      bloom: shot.look.bloom,
      bloomThreshold: shot.look.bloomThreshold,
      focus: cam.pos.distanceTo(cam.tgt),
      aperture: shot.aperture ?? 0,
    });
  }

  private shotsAt(t: number): [Shot, number][] {
    const out: [Shot, number][] = [];
    const L = this.shots;
    for (let i = 0; i < L.length; i++) {
      const s = L[i];
      const inD = s.dissolve ? D / 2 : 0;
      const outD = L[i + 1]?.dissolve ? D / 2 : 0;
      if (t < s.a - inD || t >= s.b + outD) continue;
      let w = 1;
      if (inD > 0 && t < s.a + inD) w = remap(t, s.a - inD, s.a + inD);
      if (outD > 0 && t > s.b - outD) w = Math.min(w, 1 - remap(t, s.b - outD, s.b + outD));
      if (w > 0.001) out.push([s, w]);
    }
    if (!out.length) out.push([L[L.length - 1], 1]);
    return out;
  }

  frame(t: number, _fps: number, _quality: number) {
    const list = this.shotsAt(t);
    const two = list.length === 2;
    this.core.begin();
    list.forEach(([shot, w], li) => {
      this.core.setLayer(two ? li : 0);
      this.renderShot(shot, t, two ? 1 : w);
    });
    this.core.setLayer(0);
    const gradeOf = (s: Shot): Grade => ({ ...DEFAULT_GRADE, ...s.look.grade });
    if (two) {
      const [[s0, w0], [s1, w1]] = list;
      this.core.finish(gradeOf(s0), gradeOf(s1), w1 / Math.max(1e-6, w0 + w1));
    } else this.core.finish(gradeOf(list[0][0]));
  }

  dispose() {
    this.core.dispose();
  }
}
export const SHOT_LIST = shots;
