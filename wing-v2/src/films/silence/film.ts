// The Silence Seller (بياع الهدوء): an Egyptian-Arabic Short in the channel's house style, cast with the channel's own
// bean people (engine/beanCast.ts). 32 shots cut on the picturable word (SHOTLIST.md), from Araby's voice and its word
// times. The render machinery (Core: ink, bloom, grade, dissolves) is the kit's; the places, cast and shots are this film's.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { BEAN_SPECS, BeanActor, BeanPose, BeanRole, beanLathe, clay } from '../../engine/beanCast';
import { Sky } from '../../engine/sky';
import { easeInCubic, easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { EnvKind, Look, skyLight } from '../wing2/looks';
import {
  Ant, buildAnt, buildRooster, buildRoom, buildTown, buildTruck, buildYard, CART, CART_TOP, CLOCK, GROCER_STAND, makeCrate, makeJar,
  MOON_DIR, OVEN, PILE, ROOM, ROOM_WIN, Room, Rooster, ROOSTER, SUN_DIR, Town, Truck, WH_DOOR, WIN_TARGET, Yard,
} from './world';
import words from './words.json';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const D = 9 / 30; // a dissolve: 9 frames
export const DURATION = 51.27; // the voice's own length: floor(51.27 x 30) = 1538 frames
export interface Cam { pos: THREE.Vector3; tgt: THREE.Vector3; fov?: number; roll?: number }
type Place = 'town' | 'yard' | 'room';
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

// ---------------------------------------------------------------- the word times
const WORDS = words as Word[];
const T = (i: number) => {
  const w = WORDS[i];
  if (!w) throw new Error(`silence: no word #${i}`);
  return w.s;
};
const W = {
  shout: T(5), appear: T(6), jars: T(9), calm: T(13), jarW: T(14), ten: T(15), laugh: T(17), grocer: T(20), jarG: T(24), con: T(29),
  said: T(30), open1: T(32), knowE: WORDS[36].e, baker: T(37), bought: T(38), opened: T(40), oven: T(41), ovenQ: T(42), kids: T(43), kidsQ: T(44),
  even: T(45), rooster: T(46), roof: T(49), roosterQ: T(50), nextDay: T(51), queue: T(53), end: T(56), n100: T(57), n1000: T(59), town: T(60),
  soThat: T(64), ant: T(67), rich: T(70), till: T(75), girl: T(77), woke: T(79), clock: T(80), three: T(81), looked: T(83), window: T(85),
  found: T(86), truck: T(87), out: T(89), wh: T(91), full: T(93), drums: T(94), horns: T(95), whistles: T(96), around: T(97), houses: T(99),
  stops: T(102), every: T(104), winW: T(105), idea: T(106), never: T(108), he: T(112), noise: T(115), night: T(116), sells: T(117), morning: T(120),
  jarE: T(121), empty: T(122), girlRan: T(124), ran: T(125), told: T(128), all: T(131), baker2: T(132), town2: T(134), man: T(136), fled: T(137),
  sun: T(139), after: T(140), week: T(141), other: T(142), every2: T(145), shout2: T(148), appear2: T(149), end2: DURATION,
};

/** lip sync: 0..1 jaw opening while words i0..i1 are spoken */
function talk(t: number, i0: number, i1: number) {
  for (let i = i0; i <= i1; i++) {
    const x = WORDS[i];
    if (t < x.s - 0.02 || t >= x.e) continue;
    const k = Math.floor((t - x.s) * 14);
    const h = Math.abs(Math.sin(k * 12.9898 + x.s * 78.233) * 43758.5453) % 1;
    return 0.35 + 0.65 * h;
  }
  return 0;
}
const shoutK = (t: number, ph = 0) => 0.65 + 0.35 * Math.abs(Math.sin(t * 13 + ph));

// ---------------------------------------------------------------- the light
const DAYL: Look = {
  hemiSky: '#dff0fb', hemiGround: '#b89a70', hemi: 1.1, envKind: 'day', env: 0.9,
  key: 3.0, keyColor: '#fff1d6', keyDir: SUN_DIR,
  fog: '#c4e2f2', fogDensity: 0.006, clear: '#c4e2f2', tint: [1, 1, 1],
  ink: 0.5, bloom: 0.14, bloomThreshold: 1.2,
  grade: { exposure: 1.02, lift: 0.04, gain: 1.0, sat: 1.22, contrast: 1.05, warm: 0.01 },
  shadow: [0, 0, 10],
  sky: { top: '#1f78d8', horizon: '#b8e2f6', bottom: '#c4e2f2', clouds: 0.4, cloudCol: '#ffffff', stars: 0, moon: 0, bands: 0 },
  lamp: 0,
};
const day = (cx: number, cz: number, half = 8): Look => ({ ...DAYL, shadow: [cx, cz, half] });
const NIGHTL: Look = {
  hemiSky: '#8296f5', hemiGround: '#4a3d72', hemi: 1.38, envKind: 'night', env: 1.2,
  key: 2.85, keyColor: '#c0ceff', keyDir: MOON_DIR,
  fog: '#35459e', fogDensity: 0.01, clear: '#35459e', tint: [1, 1, 1],
  ink: 0.68, bloom: 0.48, bloomThreshold: 0.88,
  grade: { exposure: 1.38, lift: 0.095, gain: 1.05, sat: 1.22, contrast: 1.0, gamma: 0.85, liftTint: [0.88, 0.88, 1.15] },
  shadow: [0, 0, 10],
  sky: { top: '#1b2e8a', horizon: '#5a72dc', bottom: '#35459e', clouds: 0.28, cloudCol: '#4a5cb8', stars: 1, moon: 1, bands: 0.3 },
  lamp: 1,
};
const night = (cx: number, cz: number, half = 8): Look => ({ ...NIGHTL, shadow: [cx, cz, half] });
const ROOML: Look = {
  ...NIGHTL, hemiSky: '#8a70b0', hemiGround: '#3a2a40', hemi: 0.75, envKind: 'warm', env: 0.5, key: 1.6, fog: '#2a2240', fogDensity: 0.0,
  grade: { exposure: 1.3, lift: 0.07, gain: 1.0, sat: 1.15, contrast: 1.0, gamma: 0.85, liftTint: [1.0, 0.85, 1.1] },
  shadow: [ROOM.x, 0.5, 5],
};
const DAWNL: Look = {
  ...DAYL, hemiSky: '#c8c4f0', hemiGround: '#8a7090', hemi: 1.05, envKind: 'day', env: 0.7, key: 1.8, keyColor: '#ffc8b0',
  keyDir: V(-0.2, 0.35, -0.9).normalize(), fog: '#d4b8d8', fogDensity: 0.008, clear: '#d4b8d8',
  grade: { exposure: 1.05, lift: 0.05, gain: 1.0, sat: 1.15, contrast: 1.02, warm: 0.0 },
  sky: { top: '#5a6ad0', horizon: '#f2b8c0', bottom: '#d4b8d8', clouds: 0.35, cloudCol: '#ffd6e0', stars: 0.15, moon: 0, bands: 0 },
};
const dawn = (cx: number, cz: number, half = 8): Look => ({ ...DAWNL, shadow: [cx, cz, half] });
const SUNRISEL: Look = {
  ...DAWNL, keyColor: '#ffb070', key: 2.4, keyDir: V(0.05, 0.25, -1).normalize(), fog: '#f6c090', clear: '#f6c090',
  grade: { exposure: 1.05, lift: 0.05, gain: 1.0, sat: 1.2, contrast: 1.04, warm: 0.03 },
  sky: { top: '#4a70d0', horizon: '#ffb070', bottom: '#f6c090', clouds: 0.4, cloudCol: '#ffd0a0', stars: 0, moon: 0, bands: 0 },
};
const SUNSET2L: Look = {
  ...DAYL, hemiSky: '#f0b890', hemiGround: '#784c38', hemi: 0.95, key: 2.3, keyColor: '#ffc278',
  keyDir: V(0.35, 0.42, -0.84).normalize(), fog: '#d89068', fogDensity: 0.006, clear: '#d89068',
  grade: { exposure: 0.88, lift: 0.03, gain: 0.96, sat: 1.26, contrast: 1.06, warm: 0.05 },
  shadow: [0, 2, 10],
  sky: { top: '#142458', horizon: '#e87842', bottom: '#f5a862', clouds: 0.45, cloudCol: '#ffc088', stars: 0, moon: 0, bands: 0 },
};

// ---------------------------------------------------------------- the cast
type Who = BeanRole;
const WHO: Who[] = ['salesman', 'baker', 'grocer', 'girl', 'townA', 'townB', 'townC', 'townD', 'kidA', 'kidB', 'kidC'];
const S = (w: Who) => BEAN_SPECS[w].scale ?? 1;
const eyeY = (w: Who) => 1.165 * S(w);
const headOf = (w: Who, feet: THREE.Vector3) => feet.clone().add(V(0, eyeY(w), 0));
const yawTo = (from: THREE.Vector3, to: THREE.Vector3) => Math.atan2(to.x - from.x, to.z - from.z);

// where people stand
const SALES_BEHIND = V(1.78, 0, 0.85); // at his stall: beside the cart's right end, facing the street (+z)
const SALES_IN0 = V(1.25, 0, 5.4); // where he is at the opening's first frame (walking in) — and the last frame's
const SALES_IN1 = V(0.85, 0, 5.15);
const GROCER = V(GROCER_STAND.x - 0.5, 0.14, GROCER_STAND.z + 0.25);
const BAKER_OVEN = V(OVEN.x + 0.55, 0, OVEN.z + 1.55);
const BAKER_BUY = V(1.38, 0, 2.15);
// the opening's shouting pairs (and the last shot's)
const OPEN_PPL: [Who, THREE.Vector3, number][] = [
  ['townA', V(-0.95, 0, 3.0), 1.1],
  ['townB', V(-0.2, 0, 3.15), -1.25],
  ['townC', V(1.15, 0, 1.6), -0.9],
  ['townD', V(0.35, 0, 1.75), 1.0],
  ['kidA', V(-1.2, 0, 0.6), 0.6],
  ['kidB', V(-0.75, 0, 0.15), -0.6],
];
const OPEN_CAM0: Cam = { pos: V(0.85, 2.15, 10.6), tgt: V(0.0, 1.15, -4.0), fov: 46 };
const OPEN_CAM1: Cam = { pos: V(0.65, 1.95, 8.9), tgt: V(0.0, 1.15, -4.0), fov: 46 };

function mv(t: number, a: number, b: number, p0: THREE.Vector3, p1: THREE.Vector3, ease = easeOutCubic) {
  return p0.clone().lerp(p1, ease(remap(t, a, b)));
}
function handheld(c: Cam, t: number, k = 1) {
  const d = c.pos.distanceTo(c.tgt);
  const a = 0.005 * k;
  const yaw = (noise1(t * 2.4, 21) + 0.6 * noise1(t * 5.5, 22)) * a;
  const pitch = (noise1(t * 2.2, 23) + 0.6 * noise1(t * 4.7, 24)) * a * 0.8;
  const fw = c.tgt.clone().sub(c.pos).normalize();
  const r = fw.clone().cross(V(0, 1, 0)).normalize();
  const u = r.clone().cross(fw).normalize();
  c.tgt = c.tgt.clone().addScaledVector(r, yaw * d).addScaledVector(u, pitch * d);
  c.roll = (c.roll ?? 0) + noise1(t * 1.2, 25) * 0.004 * k;
  return c;
}
/** a face close-up: camera d metres from the eyes at bearing a (0 = from +z), aimed under the eyes so the eyes sit in
 *  the upper third and the caption (70%) falls on the body */
function ecu(eye: THREE.Vector3, d: number, a: number, fov = 30, up = 0.02): Cam {
  // d is from the face (the bean's front is ~0.3 m in front of its axis); the vertical frame shows the face's full width
  const dd = d + 0.3;
  const h = 2 * d * Math.tan((fov * Math.PI) / 360);
  return { pos: eye.clone().add(V(Math.sin(a) * dd, up, Math.cos(a) * dd)), tgt: eye.clone().add(V(Math.sin(a) * 0.3, -h * 0.17, Math.cos(a) * 0.3)), fov };
}

// ---------------------------------------------------------------- the shot list (SHOTLIST.md)
function shots(): Shot[] {
  const HERO = () => CART.clone().add(V(0.15, CART_TOP, 0.22)); // the lone jar's foot
  const shouting = (f: Film, t: number, list: [Who, THREE.Vector3, number][], quiet = 0) => {
    list.forEach(([w, p, yaw], i) => {
      const k = shoutK(t, i * 1.7) * (1 - quiet);
      f.put(w, p, yaw, { expr: 'angry', talk: k, mouth: k > 0.3 ? 'o' : 'frown', arms: i % 2 ? 'point' : 'up', hand: i % 2 ? 'R' : 'L', lean: 0.08, bob: 0.02 * Math.abs(Math.sin(t * 9 + i)) });
      if (k > 0.3) f.rings(f.mouthOf(w), t, 0.55, 0.35 * S(w), i);
    });
  };
  return [
    {
      id: '01 push-in: a town where everyone shouts',
      a: 0, b: W.appear, look: day(0, 2, 10), set: 'town', hand: 0,
      cam: (t) => {
        const k = remap(t, 0, W.appear) * 0.55;
        return { pos: OPEN_CAM0.pos.clone().lerp(OPEN_CAM1.pos, k), tgt: OPEN_CAM0.tgt.clone(), fov: 46 };
      },
      act: (t, f) => f.openingCrowd(t, 0),
    },
    {
      id: '02 low tilt up: a man appears',
      a: W.appear, b: W.jars, look: day(1, 5, 5), set: 'town',
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.appear, W.jars));
        const p = f0().salesWalk(t);
        return { pos: V(lerp(2.05, 1.95, k), lerp(0.3, 0.45, k), p.z + 2.3), tgt: V(p.x - 0.1, lerp(0.55, 1.3, k), p.z), fov: 50 };
      },
      act: (t, f) => {
        const p = f.salesWalk(t);
        f.put('salesman', p, -0.5, { expr: 'smug', arms: 'carry', walk: (t - W.appear) * 1.9, look: [0.3, 0.05] });
        f.carryCrate('salesman');
        shouting(f, t, [['townC', V(1.85, 0, 1.4), -0.4], ['townD', V(-0.2, 0, 2.0), 0.6]]);
      },
    },
    {
      id: '03 push-in: empty jars marked هدوء',
      a: W.jars, b: W.jarW, look: day(0.5, 0.5, 4), set: 'town', aperture: 0.06,
      cam: (t) => {
        const j = CART.clone().add(V(-0.4, CART_TOP + 0.02, -0.12 + 0.0925));
        return { pos: mv(t, W.jars, W.calm + 0.1, V(-0.05, 1.52, 2.55), V(-0.1, 1.06, 1.12), easeInOutSine), tgt: mv(t, W.jars, W.calm + 0.1, V(0.25, 1.04, 0.2), j), fov: 34 };
      },
      act: (t, f) => {
        f.put('salesman', SALES_BEHIND, 0, { expr: 'smug', arms: 'hips', look: [0, 0] });
      },
    },
    {
      id: '04 macro: 10 جنيه',
      a: W.jarW, b: W.laugh, look: day(0.8, 0.8, 3), set: 'town', aperture: 0.04,
      cam: (t) => ({ pos: mv(t, W.jarW, W.laugh, V(0.86, 1.24, 2.45), V(0.9, 1.22, 2.15)), tgt: V(1.0, 0.96, 0.88), fov: 32 }),
      act: (t, f) => f.put('salesman', SALES_BEHIND, 0, { expr: 'smug', arms: 'hips' }),
    },
    {
      id: '05 wide: the people laugh at him',
      a: W.laugh, b: W.grocer, look: day(0.5, 1.5, 6), set: 'town',
      cam: (t) => ({ pos: mv(t, W.laugh, W.grocer, V(0.45, 1.65, 6.9), V(0.5, 1.6, 6.4), easeInOutSine), tgt: V(0.55, 1.0, 1.5), fov: 50 }),
      act: (t, f) => {
        f.put('salesman', SALES_BEHIND, 0.2, { expr: 'smug', arms: 'hips' });
        const crowd: [Who, THREE.Vector3, number][] = [['townA', V(-0.75, 0, 2.2), 0.75], ['townB', V(0.05, 0, 1.55), 0.95], ['townD', V(-0.35, 0, 0.95), 0.7], ['townC', V(0.75, 0, 2.7), 0.3], ['kidA', V(0.5, 0, 2.05), 0.55], ['kidC', V(-1.0, 0, 1.35), 0.9]];
        crowd.forEach(([w, p, yaw], i) => {
          const b = Math.abs(Math.sin(t * 15 + i * 1.3));
          f.put(w, p, yaw, { expr: 'happy', mouth: 'grin', blink: 0.55, arms: i % 3 === 0 ? 'point' : 'down', hand: 'L', bob: 0.05 * b, squash: 1 - 0.05 * b, lean: -0.1, tilt: 0.08 * Math.sin(t * 7 + i) });
        });
        f.laughLines(t);
      },
    },
    {
      id: '06 push-in: the grocer shouts, holds a jar up: empty?',
      a: W.grocer, b: W.con, look: day(2, -1, 4), set: 'town',
      cam: (t) => {
        const h = headOf('grocer', GROCER);
        const k = easeInOutSine(remap(t, W.grocer, W.con));
        return { pos: V(lerp(2.45, 2.35, k), lerp(1.6, 1.4, k), lerp(2.7, 1.2, k)), tgt: h.clone().add(V(0.0, lerp(-0.35, -0.2, k), 0)), fov: 40 };
      },
      act: (t, f) => {
        const holding = t >= W.jarG - 0.1;
        const k = smoothstep(W.jarG - 0.15, W.jarG + 0.25, t);
        const yaw = 0.05;
        f.put('grocer', GROCER, yaw, holding
          ? { expr: 'angry', exprFrom: 'shocked', exprK: k, arms: 'hold', armsFrom: 'down', armsK: k, hand: 'R', talk: talk(t, 24, 28), look: [-0.5, 0.25], turn: 0.1 }
          : { expr: 'angry', talk: shoutK(t), mouth: 'o', arms: 'hips', lean: 0.1 });
        if (!holding) f.rings(f.mouthOf('grocer'), t, 0.5, 0.42, 0);
        if (holding) f.jarInHand('grocer', 'R', 0.6);
      },
    },
    {
      id: '07 ecu: ده نصاب',
      a: W.con, b: W.said, look: day(2, -1, 3), set: 'town',
      cam: (t) => ecu(headOf('grocer', GROCER), lerp(1.75, 1.5, easeOutCubic(remap(t, W.con, W.said))), 0.05, 30),
      act: (t, f) => {
        f.put('grocer', GROCER, 0.05, { expr: 'angry', talk: talk(t, 28, 29), arms: 'hips', squash: 1.03 });
        f.steam(headOf('grocer', GROCER).add(V(0, 0.35, 0)), t, W.con - 0.1);
      },
    },
    {
      id: '08 ecu: open it at home and you will see',
      a: W.said, b: W.baker, look: day(0.5, -0.4, 3), set: 'town',
      cam: (t) => {
        const e = headOf('salesman', SALES_BEHIND);
        return ecu(e, lerp(1.85, 1.55, easeInOutSine(remap(t, W.said, W.baker))), -0.25, 30);
      },
      act: (t, f) => {
        f.put('salesman', SALES_BEHIND, -0.25, { expr: 'smug', arms: 'hold', hand: 'L', talk: talk(t, 30, 36), look: [0.05, 0.05], tilt: 0.04 * Math.sin(t * 2) });
        f.jarInHand('salesman', 'L', 1);
      },
    },
    {
      id: '09 ots: the baker buys one and opens it',
      a: W.baker, b: W.oven, look: day(0.5, 0.8, 4), set: 'town',
      cam: (t) => {
        const h = headOf('baker', BAKER_BUY);
        const k = easeInOutSine(remap(t, W.baker, W.oven));
        return { pos: V(lerp(3.35, 3.15, k), lerp(1.8, 1.65, k), lerp(-0.75, -0.25, k)), tgt: h.clone().add(V(0.0, lerp(-0.3, -0.35, k), 0)), fov: 42 };
      },
      act: (t, f) => {
        const paid = t > W.bought + 0.25;
        f.put('salesman', SALES_BEHIND, yawTo(SALES_BEHIND, BAKER_BUY), { expr: 'smug', arms: paid ? 'hips' : 'point', hand: 'L' });
        const k = smoothstep(W.bought + 0.2, W.bought + 0.5, t);
        f.put('baker', BAKER_BUY, yawTo(BAKER_BUY, SALES_BEHIND), { expr: t > W.opened + 0.1 ? 'shocked' : 'neutral', arms: paid ? 'hold' : 'point', armsFrom: 'point', armsK: k, hand: 'R', look: paid ? [0.3, 0.3] : [0, 0.1] });
        if (paid) f.jarInHand('baker', 'R', 1, t > W.opened ? t - W.opened : -1);
        else f.coinIn('baker', 'R');
        if (t > W.opened) f.hush(f.jarTop(), t - W.opened);
      },
    },
    {
      id: '10 push-in: the oven goes quiet',
      a: W.oven, b: W.kids, look: day(-1.6, -2.6, 4), set: 'town',
      cam: (t) => ({ pos: mv(t, W.oven, W.kids, V(1.55, 1.55, -1.3), V(0.95, 1.3, -1.75), easeInOutSine), tgt: V(-1.5, 0.8, -2.95), fov: 46 }),
      act: (t, f) => {
        const q = smoothstep(W.ovenQ, W.ovenQ + 0.25, t);
        f.ovenFire(t, 1 - q * 0.92);
        if (q < 0.5) f.rings(V(-1.25, 1.05, -2.8), t, 0.4, 0.45, 0);
        f.put('baker', BAKER_OVEN, -0.5, { expr: q > 0.5 ? 'shocked' : 'neutral', look: [-0.6, 0], arms: 'down' });
      },
    },
    {
      id: '11 wide low: the kids go quiet',
      a: W.kids, b: W.even, look: day(0.3, -5.5, 4), set: 'town',
      cam: (t) => ({ pos: mv(t, W.kids, W.even, V(0.35, 0.7, -0.6), V(0.3, 0.68, -1.1), easeInOutSine), tgt: V(0.25, 0.6, -5.6), fov: 46 }),
      act: (t, f) => {
        const q = t >= W.kidsQ + 0.08;
        const kids: [Who, THREE.Vector3][] = [['kidA', V(-0.55, 0, -5.5)], ['kidB', V(0.3, 0, -5.15)], ['kidC', V(1.05, 0, -5.75)]];
        kids.forEach(([w, p], i) => {
          const hop = q ? 0 : Math.max(0, Math.sin(t * 11 + i * 2)) * 0.14;
          f.put(w, p, (i - 1) * -0.35, q
            ? { expr: 'shocked', mouth: 'flat', arms: 'down', squash: 1.04, look: [0, 0.1] }
            : { expr: 'angry', talk: shoutK(t, i), mouth: 'o', arms: 'up', hop, squash: hop > 0.01 ? 1.06 : 0.95 });
          if (!q) f.rings(f.mouthOf(w), t, 0.45, 0.28, i);
        });
      },
    },
    {
      id: '12 crane up: even the rooster on the roof',
      a: W.even, b: W.nextDay, look: day(3, -9, 5), set: 'town',
      cam: (t) => {
        const k = easeInOutCubic(remap(t, W.even, W.roof + 0.25));
        return { pos: V(lerp(1.2, 2.05, k), lerp(1.4, 4.92, k), lerp(-6.0, -8.35, k)), tgt: V(lerp(3.5, ROOSTER.x, k), lerp(1.8, ROOSTER.y + 0.36, k), ROOSTER.z), fov: lerp(44, 32, k) };
      },
      act: (t, f) => {
        const q = smoothstep(W.roosterQ, W.roosterQ + 0.12, t);
        f.roosterPose(t, q);
        if (q < 0.5) f.rings(ROOSTER.clone().add(V(-0.12, 0.62, 0.1)), t, 0.45, 0.4, 0);
      },
    },
    {
      id: '13 crane up: next day the queue runs to the end of the street',
      a: W.nextDay, b: W.n100, dissolve: true, look: day(0, -12, 18), set: 'town',
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.nextDay - D, W.n100));
        return { pos: V(lerp(1.6, 1.3, k), lerp(1.7, 6.8, k), lerp(5.2, 7.6, k)), tgt: V(lerp(-0.6, -0.5, k), lerp(1.1, 0.2, k), lerp(-6, -20, k)), fov: 46 };
      },
      act: (t, f) => f.queue(t),
    },
    {
      id: '14 macro: the counter 100 -> 1000',
      a: W.n100, b: W.town, look: day(0.5, 1, 3), set: 'town', aperture: 0.03,
      cam: (t) => ({ pos: mv(t, W.n100, W.town, V(0.52, 0.9, 3.25), V(0.51, 0.86, 3.0)), tgt: V(0.5, 0.62, 1.0), fov: 32 }),
      act: (t, f) => {
        f.counterShow(t >= W.n1000 - 0.03 ? 1 : 0, t - W.n1000);
        f.queue(t, true);
      },
    },
    {
      id: '15 wide: the whole town quiet',
      a: W.town, b: W.soThat, look: day(0, -2, 12), set: 'town',
      cam: (t) => ({ pos: mv(t, W.town, W.soThat, V(0.6, 2.2, 9.5), V(0.4, 4.0, 10.8), easeInOutSine), tgt: V(0, 1.2, -6), fov: 46 }),
      act: (t, f) => f.quietTown(t),
    },
    {
      id: '16 crane down: you can hear the ant walking',
      a: W.soThat, b: W.rich, look: day(0.3, 3, 3), set: 'town', aperture: 0.1,
      cam: (t) => {
        const k = easeInOutCubic(remap(t, W.soThat, W.ant + 0.15));
        const a = f0().antPos(t);
        return { pos: V(lerp(0.75, a.x + 0.06, k), lerp(1.55, 0.11, k), lerp(5.2, a.z + 0.34, k)), tgt: V(lerp(0.4, a.x - 0.01, k), lerp(0.25, 0.035, k), lerp(2.8, a.z, k)), fov: lerp(44, 34, k) };
      },
      act: (t, f) => {
        f.quietTown(t);
        f.antWalk(t);
      },
    },
    {
      id: '17 low tilt up: the richest man in town',
      a: W.rich, b: W.till, look: day(-1, 3, 4), set: 'town',
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.rich, W.till));
        return { pos: V(lerp(-0.15, -0.3, k), lerp(0.22, 0.35, k), lerp(5.6, 5.4, k)), tgt: V(PILE.x, lerp(0.8, 1.85, k), PILE.z), fov: 50 };
      },
      act: (t, f) => {
        f.town.pile.visible = true;
        f.put('salesman', PILE.clone().add(V(0, 0.66, 0)), 0.05, { expr: 'smug', arms: 'hips', look: [0.1, 0.1], tilt: 0.05 * Math.sin(t * 2.3) });
        f.glints(PILE.clone().add(V(0, 0.4, 0.9)), t);
      },
    },
    {
      id: '18 ecu: a little girl wakes up',
      a: W.till, b: W.clock, dissolve: true, look: ROOML, set: 'room',
      cam: (t) => ecu(headOf('girl', V(ROOM.x + 0.15, 0, ROOM_WIN.z - 2.5)), lerp(2.0, 1.75, easeOutCubic(remap(t, W.till, W.clock))), 0.3, 32),
      act: (t, f) => {
        const open = smoothstep(W.woke, W.woke + 0.12, t);
        f.put('girl', V(ROOM.x + 0.15, 0, ROOM_WIN.z - 2.5), 0.3, { expr: open > 0.5 ? 'shocked' : 'neutral', blink: 1 - open, mouth: open > 0.5 ? 'o' : 'dot', squash: 1 + 0.04 * open, look: [0, 0.05] });
      },
    },
    {
      id: '19 macro: 3:00 on the clock',
      a: W.clock, b: W.looked, look: ROOML, set: 'room', aperture: 0.05,
      cam: (t) => {
        const fwd = V(Math.sin(Math.PI + 0.3), 0, Math.cos(Math.PI + 0.3));
        const c = CLOCK.clone().add(V(0, 0.085, 0));
        return { pos: c.clone().addScaledVector(fwd, lerp(1.15, 1.0, remap(t, W.clock, W.looked))).add(V(0, 0.06, 0)), tgt: c.clone().add(V(0, -0.07, 0)), fov: 30 };
      },
      act: (t, f) => f.put('girl', V(ROOM.x + 0.15, 0, ROOM_WIN.z - 2.5), 0.3, { expr: 'worried', look: [0.5, -0.2] }),
    },
    {
      id: '20 push-in: she looks out of the window',
      a: W.looked, b: W.found, look: night(ROOM.x, 2, 5), set: 'room',
      cam: (t) => ({ pos: mv(t, W.looked, W.found, V(ROOM.x + 0.55, 1.55, ROOM_WIN.z + 4.6), V(ROOM.x + 0.15, 1.45, ROOM_WIN.z + 1.75), easeInOutSine), tgt: V(ROOM.x, 1.22, ROOM_WIN.z), fov: 40 }),
      act: (t, f) => {
        f.put('girl', V(ROOM.x, 0.45, ROOM_WIN.z - 0.4), 0, { expr: 'worried', look: [0.35, -0.25], arms: 'down' });
        f.room.lamp.intensity = 6;
      },
    },
    {
      id: '21 wide (her view): a big truck out of the man\'s warehouse',
      a: W.found, b: W.full, look: night(WH_DOOR.x, WH_DOOR.z + 3, 12), set: 'yard',
      cam: (t) => ({ pos: mv(t, W.found, W.full, V(WH_DOOR.x - 7.5, 7.8, WH_DOOR.z + 17), V(WH_DOOR.x - 6.8, 7.0, WH_DOOR.z + 15.5), easeInOutSine), tgt: V(WH_DOOR.x - 0.3, 2.2, WH_DOOR.z + 1.5), fov: 46 }),
      act: (t, f) => {
        const z = lerp(WH_DOOR.z - 6.5, WH_DOOR.z + 4.5, easeInOutSine(remap(t, W.found - 0.2, W.full + 0.4)));
        f.truckAt(V(WH_DOOR.x, 0, z), 0, t, (t - W.found) * 3, 0.4);
        f.yard.inLight.intensity = 12;
        f.fillAt(V(WH_DOOR.x - 1.5, 3.0, WH_DOOR.z + 5.0), 10, '#ffd89a');
      },
    },
    {
      id: '22 orbit: full of drums, horns and whistles',
      a: W.full, b: W.around, look: night(WH_DOOR.x, WH_DOOR.z + 5, 7), set: 'yard',
      cam: (t) => {
        const c = V(WH_DOOR.x, 1.4, WH_DOOR.z + 4.5 - 0.9);
        const a = lerp(0.65, 1.75, easeInOutSine(remap(t, W.full, W.around)));
        const tz = lerp(-1.0, 0.4, smoothstep(W.horns, W.whistles + 0.2, t));
        return { pos: c.clone().add(V(Math.sin(a) * 4.6, lerp(3.4, 2.7, remap(t, W.full, W.around)), Math.cos(a) * 4.6)), tgt: c.clone().add(V(0, 0.2, tz)), fov: 44 };
      },
      act: (t, f) => {
        f.truckAt(V(WH_DOOR.x, 0, WH_DOOR.z + 4.5), 0, t, 0, 1, true);
        f.yard.inLight.intensity = 12;
        f.fillAt(V(WH_DOOR.x + 2.4, 3.2, WH_DOOR.z + 4.5), 11, '#ffd89a');
      },
    },
    {
      id: '23 ground track: house by house, it stops at every window',
      a: W.around, b: W.idea, look: night(-1.5, -13, 10), set: 'town',
      cam: (t) => {
        const p = f0().truckTrack(t);
        const k = smoothstep(W.stops, W.winW + 0.2, t);
        // tracking behind and right of the truck as it rolls down the street; when it stops, up to the window
        const pos = V(lerp(1.55, 2.1, k), lerp(1.0, 2.0, k), p.z + lerp(6.4, 7.8, k));
        const tgt = V(lerp(p.x, WIN_TARGET.x + 0.4, k), lerp(1.4, 2.5, k), lerp(p.z - 1.5, WIN_TARGET.z, k));
        return { pos, tgt, fov: lerp(50, 50, k) };
      },
      act: (t, f) => {
        const p = f.truckTrack(t);
        const moving = t < W.stops + 0.3;
        f.truckAt(p, Math.PI, t, f.truckRoll(t), 1, !moving || t > W.houses);
        f.town.winTarget.emissiveIntensity = t > W.winW ? 2.2 : 0;
        f.fillAt(p.clone().add(V(2.5, 3.2, 3.5)), 6.5, '#ffd89a');
      },
    },
    {
      id: '24 push-in macro: he never sold silence',
      a: W.idea, b: W.he, look: day(0.6, 0.8, 3), set: 'town', aperture: 0.08,
      cam: (t) => {
        const j = HERO().add(V(0, 0.02, 0));
        return { pos: mv(t, W.idea, W.he, j.clone().add(V(0.06, 0.14, 1.05)), j.clone().add(V(0.02, 0.05, 0.50)), easeInOutSine), tgt: j, fov: 30 };
      },
      act: (t, f) => f.put('salesman', SALES_BEHIND, 0, { expr: 'neutral', arms: 'hips' }),
    },
    {
      id: '25 low tilt up: he makes the noise at night',
      a: W.he, b: W.sells, look: night(-1.2, -15, 6), set: 'town',
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.he, W.sells));
        const h = f0().truckBed();
        return { pos: V(lerp(1.55, 1.45, k), lerp(1.3, 1.45, k), h.z + 0.85), tgt: V(h.x, lerp(1.55, 2.0, k), h.z), fov: 50 };
      },
      act: (t, f) => {
        const p = f.truckTrack(W.idea);
        f.truckAt(p, Math.PI, t, 0, 1, true);
        f.town.winTarget.emissiveIntensity = 1.8;
        const h = f.truckBed();
        f.put('salesman', h, yawTo(h, V(1.4, 0, h.z + 0.55)) - 0.3, { expr: 'happy', mouth: 'grin', arms: 'drum', phase: t * 4, bob: 0.03 * Math.abs(Math.sin(t * 12.5)), look: [-0.2, 0.15] });
        f.fillAt(h.clone().add(V(1.8, 2.5, 1.8)), 9, '#ffe2ad');
      },
    },
    {
      id: '26 ots: and sells you the cure in the morning',
      a: W.sells, b: W.jarE, look: day(0.4, 0.6, 4), set: 'town',
      cam: (t) => ({ pos: mv(t, W.sells, W.jarE, V(2.45, 1.88, 4.35), V(2.35, 1.84, 3.95), easeInOutSine), tgt: headOf('salesman', SALES_BEHIND).add(V(-0.22, -0.22, 0)), fov: 42 }),
      act: (t, f) => {
        const k = smoothstep(W.sells, W.sells + 0.35, t);
        const cust = V(0.85, 0, 2.35);
        f.put('salesman', SALES_BEHIND, yawTo(SALES_BEHIND, cust), { expr: 'happy', arms: 'hold', armsFrom: 'down', armsK: k, hand: 'R', look: [0.1, 0.1] });
        f.jarInHand('salesman', 'R', 1);
        f.put('townD', cust, yawTo(cust, SALES_BEHIND), { expr: 'worried', arms: 'point', hand: 'L', squash: 0.97, lean: 0.06 });
      },
    },
    {
      id: '27 crane down (top-down): and the jar really is empty',
      a: W.jarE, b: W.girlRan, look: day(0.6, 0.8, 3), set: 'town', aperture: 0.05,
      cam: (t) => {
        const j = HERO();
        const k = easeInOutSine(remap(t, W.jarE, W.girlRan));
        return { pos: j.clone().add(V(0.0, lerp(0.75, 0.47, k), 0.035)), tgt: j.clone().add(V(0, 0.0, 0.0)), fov: 34 };
      },
      act: (t, f) => {
        f.town.heroJar.userData.cork.visible = false;
      },
    },
    {
      id: '28 ground track: the girl runs to the baker and tells him everything',
      a: W.girlRan, b: W.baker2, look: dawn(-1, -1, 5), set: 'town',
      cam: (t) => {
        const g = f0().girlRun(t);
        const k = smoothstep(W.told - 0.3, W.told + 0.2, t);
        return { pos: V(lerp(0.1, 0.95, k), lerp(0.9, 1.1, k), lerp(g.z + 2.7, -0.1, k)), tgt: V(lerp(g.x, -1.2, k), lerp(0.6, 0.95, k), lerp(g.z, -1.55, k)), fov: lerp(48, 44, k) };
      },
      act: (t, f) => {
        const g = f.girlRun(t);
        const running = t < W.told - 0.05;
        f.put('girl', g, running ? Math.PI - 0.12 : Math.PI + 0.1, running
          ? { expr: 'worried', walk: (t - W.girlRan) * 3.2, lean: 0.18, arms: 'down', look: [0, 0.1] }
          : { expr: 'worried', arms: 'up', armsFrom: 'down', armsK: 0.6 + 0.4 * Math.sin(t * 9), talk: talk(t, 128, 131), hop: 0.03 * Math.abs(Math.sin(t * 10)), look: [0, 0.4] });
        const shocked = t > W.all;
        f.put('baker', V(-1.3, 0, -2.05), 0.0, { expr: shocked ? 'shocked' : 'neutral', lean: 0.18, look: [0.05, -0.5], squash: shocked ? 1.05 : 1 });
        f.ovenFire(t, 0.6);
      },
    },
    {
      id: '29 wide: the baker tells the whole town',
      a: W.baker2, b: W.man, look: dawn(0, -3, 8), set: 'town',
      cam: (t) => ({ pos: mv(t, W.baker2, W.man, V(0.95, 2.05, -8.0), V(0.85, 1.95, -7.4), easeInOutSine), tgt: V(0.2, 1.0, -1.6), fov: 50 }),
      act: (t, f) => {
        const bp = V(-0.95, 0, -3.3);
        const sp = V(1.15, 0, -5.0);
        f.put('baker', bp, 0.9, { expr: 'angry', arms: 'point', hand: 'R', talk: talk(t, 132, 135), lean: 0.05 });
        const turnK = smoothstep(W.town2, W.town2 + 0.45, t);
        const ppl: [Who, THREE.Vector3][] = [['townA', V(-1.2, 0, -1.2)], ['townB', V(-0.2, 0, -1.6)], ['townC', V(0.75, 0, -0.9)], ['townD', V(1.25, 0, -2.0)], ['grocer', V(0.2, 0, -0.4)], ['kidA', V(0.35, 0, -2.4)], ['kidB', V(-0.6, 0, -2.3)]];
        ppl.forEach(([w, p], i) => {
          f.put(w, p, lerp(yawTo(p, bp), yawTo(p, sp), turnK), { expr: 'angry', exprFrom: 'shocked', exprK: turnK, arms: turnK > 0.5 && i % 2 ? 'point' : 'hips', hand: 'R' });
        });
        f.put('salesman', sp, -0.9 + 0.6 * turnK, { expr: turnK > 0.5 ? 'shocked' : 'smug', exprFrom: 'smug', exprK: turnK, arms: 'carry', squash: 1 + 0.05 * turnK });
        f.carryCrate('salesman');
      },
    },
    {
      id: '30 ground track: the man runs before sunrise',
      a: W.man, b: W.after, look: { ...SUNRISEL, shadow: [0, -5, 8] }, set: 'town',
      cam: (t) => {
        const p = f0().fleePos(t);
        return { pos: V(0.55, 0.55, p.z + 3.4 + 0.4 * remap(t, W.man, W.after)), tgt: V(0.0, 1.45, p.z - 7), fov: 50 };
      },
      act: (t, f) => {
        const p = f.fleePos(t);
        f.put('salesman', p, Math.PI + 0.1, { expr: 'shocked', arms: 'carry', walk: (t - W.man) * 3.4, lean: 0.22 });
        f.carryCrate('salesman');
        f.sunUp(0.3 + 0.7 * remap(t, W.man, W.after + 0.5));
      },
    },
    {
      id: '31 crane down: a week later, another town',
      a: W.after, b: W.every2, dissolve: true, look: SUNSET2L, set: 'town',
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.after - D, W.every2));
        return { pos: V(lerp(0.2, 0.55, k), lerp(7.5, 3.2, k), lerp(16, 13.2, k)), tgt: V(0, lerp(0.6, 1.15, k), -5), fov: 46 };
      },
      act: (t, f) => {
        f.palette(1);
        f.openingCrowd(t, 1, true);
      },
    },
    {
      id: '32 push-in (loop): another town, the same man appears with empty jars',
      a: W.every2, b: W.end2, look: SUNSET2L, set: 'town', hand: 0,
      cam: (t) => {
        // arrives at the opening's first frame, at the opening's speed: the literal loop
        const sp = OPEN_CAM1.pos.clone().sub(OPEN_CAM0.pos).multiplyScalar(0.55 / W.appear);
        const back = W.end2 - t;
        return { pos: OPEN_CAM0.pos.clone().addScaledVector(sp, -back), tgt: OPEN_CAM0.tgt.clone(), fov: 46 };
      },
      act: (t, f) => {
        f.palette(1);
        f.openingCrowd(t, 1);
      },
    },
  ];
}

// the film instance, for camera functions that read the world
let FILM: Film | null = null;
const f0 = () => FILM!;

// ---------------------------------------------------------------- cheap crowd beans (the queue's far end)
class Extra {
  readonly root = new THREE.Group();
  readonly blob: THREE.Mesh;
  private body: THREE.Mesh;
  private eyes: THREE.Group;
  constructor(geo: THREE.BufferGeometry, color: string, readonly scale: number, blobTex: THREE.Texture) {
    this.body = new THREE.Mesh(geo, clay(color));
    this.body.castShadow = true;
    this.body.receiveShadow = true;
    this.root.add(this.body);
    this.eyes = new THREE.Group();
    this.root.add(this.eyes);
    const ew = new THREE.MeshStandardMaterial({ color: '#fbfaf6', roughness: 0.35 });
    const pu = new THREE.MeshStandardMaterial({ color: '#1c120e', roughness: 0.3 });
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), ew);
      e.position.set(s * 0.085, 1.165, 0.255);
      this.eyes.add(e);
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), pu);
      p.position.set(s * 0.085, 1.165, 0.3);
      this.eyes.add(p);
    }
    const legM = clay(color);
    for (const s of [-1, 1]) {
      const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.2, 4, 10), legM);
      l.position.set(s * 0.115, 0.2, 0);
      l.castShadow = true;
      this.root.add(l);
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8), new THREE.MeshStandardMaterial({ color: '#3a2a20', roughness: 0.6 }));
      sh.scale.set(1, 0.6, 1.4);
      sh.position.set(s * 0.115, 0.05, 0.03);
      this.root.add(sh);
    }
    this.root.scale.setScalar(scale);
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, color: '#3a2414', opacity: 0.55 }));
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.scale.set(0.95 * scale, 0.7 * scale, 1);
    this.blob.layers.set(1);
  }
  place(p: THREE.Vector3, yaw: number, bob: number) {
    this.root.visible = this.blob.visible = true;
    this.root.position.set(p.x, p.y + bob, p.z);
    this.root.rotation.y = yaw;
    this.blob.position.set(p.x, p.y + 0.004, p.z + 0.02);
  }
  hide() {
    this.root.visible = this.blob.visible = false;
  }
}
function blobTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.7)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}
/** comic shout rings "(( ))": two arcs either side, white with a dark rim */
function ringTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const c = cv.getContext('2d')!;
  c.lineCap = 'round';
  for (const [w, col] of [[20, 'rgba(30,20,40,0.85)'], [10, 'rgba(255,255,255,1)']] as [number, string][]) {
    c.lineWidth = w;
    c.strokeStyle = col;
    for (const [cx, a0, a1] of [[156, -0.52, 0.52], [100, Math.PI - 0.52, Math.PI + 0.52]] as [number, number, number][]) {
      c.beginPath();
      c.arc(cx, 128, 86, a0, a1);
      c.stroke();
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------- the film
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
  yard: Yard;
  room: Room;
  truck: Truck;
  rooster: Rooster;
  ant: Ant;
  private crate: THREE.Group; // the crate a character carries
  private handJar: THREE.Group; // the jar in a hand
  private coin: THREE.Mesh;
  private ringPool: THREE.Mesh[] = [];
  private ringUsed = 0;
  private puffs: THREE.Mesh[] = [];
  private puffUsed = 0;
  private hushM: THREE.Mesh;
  private sun: THREE.Mesh;
  private fill = new THREE.PointLight('#ffffff', 0, 8, 1.5);
  private beams: THREE.Mesh[] = [];
  private glint: THREE.Mesh[] = [];
  private placed = new Set<Who>();
  private curT = 0;
  private pal = 0;
  private jarTopP = new THREE.Vector3();

  static create(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    return new Film(canvas, o);
  }

  private constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    FILM = this;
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
    this.sky.mat.uniforms.uMoonDir.value.copy(MOON_DIR);
    this.town = buildTown(s);
    this.yard = buildYard(s);
    this.room = buildRoom(s);
    this.truck = buildTruck(s);
    this.rooster = buildRooster(s);
    this.ant = buildAnt(s);
    for (const w of WHO) {
      const a = new BeanActor(BEAN_SPECS[w]);
      this.cast[w] = a;
      s.add(a.root, a.blob);
      a.hide();
    }
    // the queue's far end: cheap beans
    const geo = beanLathe();
    const bt = blobTexture();
    const cols = ['#b5502f', '#1f8a7a', '#c98a1c', '#56739a', '#2453c8', '#e0338f', '#6e7f22', '#d8352a', '#8a4ab0', '#3fa7a0'];
    for (let i = 0; i < 34; i++) {
      const e = new Extra(geo, cols[i % cols.length], i % 5 === 3 ? 0.68 : 0.95 + 0.08 * Math.sin(i * 3.1), bt);
      s.add(e.root, e.blob);
      e.hide();
      this.extras.push(e);
    }
    // props that move between characters
    this.crate = makeCrate();
    s.add(this.crate);
    this.handJar = makeJar();
    s.add(this.handJar);
    this.coin = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 20), new THREE.MeshPhysicalMaterial({ color: '#f2b52a', roughness: 0.25, metalness: 0.9 }));
    s.add(this.coin);
    // fx: shout rings, steam puffs, the hush wave, the sun, headlight beams, coin glints
    const rt = ringTexture();
    for (let i = 0; i < 60; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: rt, transparent: true, depthWrite: false, fog: false }));
      m.layers.set(1);
      m.renderOrder = 10;
      s.add(m);
      this.ringPool.push(m);
    }
    const puffM = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, transparent: true, opacity: 0.92, emissive: '#ffffff', emissiveIntensity: 0.25 });
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), puffM);
      m.layers.set(1);
      s.add(m);
      this.puffs.push(m);
    }
    this.hushM = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.MeshBasicMaterial({ color: '#aee6ff', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.hushM.layers.set(1);
    s.add(this.hushM);
    this.sun = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd27a').multiplyScalar(2.2), fog: false }));
    this.sun.layers.set(1);
    s.add(this.sun);
    for (const sx of [-0.8, 0.8]) {
      const g = new THREE.ConeGeometry(1.3, 7, 24, 1, true);
      g.translate(0, -3.5, 0);
      g.rotateX(-Math.PI / 2);
      const b = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#fff2c0', transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
      b.position.set(sx, 1.15, 2.8);
      b.layers.set(1);
      this.truck.group.add(b);
      this.beams.push(b);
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
    // a few pebbles round the ant's path (macro detail)
    const peb = clay('#b8a488', { rough: 0.9, bump: 1 });
    for (let i = 0; i < 9; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.012 + 0.01 * (i % 3), 10, 8), peb);
      p.position.set(0.12 + ((i * 0.37) % 0.6) - 0.2, 0.005, 2.9 + ((i * 0.53) % 0.35));
      p.scale.y = 0.55;
      p.receiveShadow = p.castShadow = true;
      this.town.group.add(p);
    }
    this.core.collect(s);
  }

  // ------------------------------------------------ the cast
  put(w: Who, p: THREE.Vector3, yaw: number, pose: BeanPose) {
    const a = this.cast[w];
    a.place(p.x, p.y, p.z, yaw);
    a.draw(this.alive(w, pose));
    this.placed.add(w);
  }
  /** nobody is ever still: breathing, a little sway and a blink every ~3 s on each one's own phase */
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
  /** the salesman striding in (the opening and S2) */
  salesWalk(t: number) {
    return SALES_IN0.clone().lerp(SALES_IN1, remap(t, W.appear, W.jars));
  }
  carryCrate(w: Who) {
    const a = this.cast[w];
    const s = S(w);
    const y = a.root.rotation.y;
    const fwd = V(Math.sin(y), 0, Math.cos(y));
    this.crate.visible = true;
    this.crate.position.copy(a.root.position).addScaledVector(fwd, 0.48 * s).add(V(0, 0.62 * s + (a.root.position.y > 0.2 ? 0 : 0), 0));
    this.crate.rotation.set(0, y, 0);
    this.crate.scale.setScalar(s * 0.95);
  }
  /** a jar in a mitt: the mitt holds it at its middle; opened: seconds since the cork popped (cork flies) */
  jarInHand(w: Who, side: 'L' | 'R', scale = 1, opened = -1) {
    const h = this.cast[w].hand(side);
    const j = this.handJar;
    j.visible = true;
    j.scale.setScalar(scale);
    j.position.copy(h).add(V(0, -0.12 * scale, 0.04));
    j.rotation.set(0, this.cast[w].root.rotation.y, 0);
    const cork = j.userData.cork as THREE.Mesh;
    cork.visible = true;
    if (opened >= 0) {
      cork.position.set(0.12 * opened, 0.255 + 1.6 * opened - 4.9 * opened * opened, 0.05 * opened);
      cork.rotation.set(opened * 9, 0, opened * 6);
      cork.visible = opened < 0.6;
    } else {
      cork.position.set(0, 0.255, 0);
      cork.rotation.set(0, 0, 0);
    }
    this.jarTopP.copy(j.position).add(V(0, 0.25 * scale, 0));
  }
  jarTop() {
    return this.jarTopP.clone();
  }
  coinIn(w: Who, side: 'L' | 'R') {
    const h = this.cast[w].hand(side);
    this.coin.visible = true;
    this.coin.position.copy(h).add(V(0, 0.05, 0.02));
    this.coin.rotation.set(Math.PI / 2, 0, 0);
  }

  // ------------------------------------------------ fx
  /** continuous shout rings from p: three on the go, period seconds each, up to size metres across */
  rings(p: THREE.Vector3, t: number, period: number, size: number, seed: number) {
    for (let k = 0; k < 3; k++) {
      if (this.ringUsed >= this.ringPool.length) return;
      const m = this.ringPool[this.ringUsed++];
      const age = (((t + seed * 0.37) / period + k / 3) % 1 + 1) % 1;
      m.visible = true;
      m.position.copy(p);
      m.lookAt(this.core.camera.position);
      m.scale.setScalar(size * (0.35 + 1.1 * age));
      (m.material as THREE.MeshBasicMaterial).opacity = Math.min(1, 1.6 * (1 - age)) * 0.95;
    }
  }
  steam(p: THREE.Vector3, t: number, t0: number) {
    if (t < t0) return;
    for (let k = 0; k < 6; k++) {
      if (this.puffUsed >= this.puffs.length) return;
      const m = this.puffs[this.puffUsed++];
      const life = 0.7;
      const age = ((t - t0) / life + k / 6) % 1;
      const side = k % 2 ? 1 : -1;
      m.visible = true;
      m.position.copy(p).add(V(side * (0.1 + age * 0.18), age * 0.38, 0));
      m.scale.setScalar(0.35 + age * 0.9);
      (m.material as THREE.MeshStandardMaterial).opacity = 0.92 * (1 - age * 0.7);
    }
  }
  hush(p: THREE.Vector3, age: number) {
    if (age < 0 || age > 0.9) return;
    this.hushM.visible = true;
    this.hushM.position.copy(p);
    this.hushM.scale.setScalar(0.05 + age * 1.6);
    (this.hushM.material as THREE.MeshBasicMaterial).opacity = 0.22 * (1 - age / 0.9);
  }
  laughLines(t: number) {
    // laughs read through bobbing faces and open mouths; a couple of small rings for the noise
    this.rings(this.mouthOf('townB'), t, 0.6, 0.3, 1);
    this.rings(this.mouthOf('townC'), t, 0.6, 0.3, 2);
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
  /** a soft extra light for one shot (a work lamp on the truck, a street lamp) */
  fillAt(p: THREE.Vector3, intensity: number, color: string) {
    this.fill.position.copy(p);
    this.fill.intensity = intensity;
    this.fill.color.set(color);
  }
  sunUp(k: number) {
    this.sun.visible = true;
    this.sun.position.set(0, -4 + 9 * k, -170);
  }
  ovenFire(t: number, k: number) {
    const f = this.town.ovenFire;
    f.children.forEach((c, i) => {
      const fl = 0.75 + 0.25 * Math.sin(t * 17 + i * 2.1) + 0.12 * Math.sin(t * 31 + i);
      c.scale.set(Math.max(0.15, k), Math.max(0.05, k * fl), Math.max(0.15, k));
      c.position.y = 0.2 * Math.max(0.05, k * fl);
    });
    this.town.ovenGlow.emissiveIntensity = 0.5 + 2.0 * k;
    this.town.ovenLight.intensity = 6 * k;
  }

  // ------------------------------------------------ the set pieces
  palette(p: number) {
    this.pal = p;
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
  openingCrowd(t0: number, town: number, far = false) {
    // town 1's last shot runs its clock back a whole film, so its last frame moves like the opening's first (the loop)
    const t = town === 0 ? t0 : t0 - W.end2;
    OPEN_PPL.forEach(([w, p, yaw], i) => {
      const k = shoutK(t, i * 1.7);
      this.put(w, p, yaw, { expr: 'angry', talk: k, mouth: 'o', arms: i % 2 ? 'point' : i === 2 ? 'up' : 'hips', hand: 'R', lean: 0.1, bob: 0.02 * Math.abs(Math.sin(t * 9 + i)) });
      if (i < 3) this.rings(this.mouthOf(w), t, 0.5, (far ? 0.42 : 0.36) * S(w), i);
      if (i === 0 || i === 3) this.steam(headOf(w, p).add(V(0, 0.42 * S(w), 0)), t, -10);
    });
    this.put('grocer', GROCER, -0.9, { expr: 'angry', talk: shoutK(t, 3), mouth: 'o', arms: 'hips' });
    this.rings(this.mouthOf('grocer'), t, 0.5, 0.4, 7);
    this.put('baker', BAKER_OVEN, 0.4, { expr: 'angry', talk: shoutK(t, 5), mouth: 'o', arms: 'up' });
    this.ovenFire(t, 1);
    // the salesman walking in at the right edge (the opening's first frame = the last frame)
    const off = V(0.22, 0, 0.1);
    let sp: THREE.Vector3 | null = null;
    if (town === 0) sp = SALES_IN0.clone().add(off).lerp(SALES_IN0, remap(t0, 0, W.appear));
    else if (t0 > W.appear2 - 0.25) sp = SALES_IN0.clone().addScaledVector(off, 4).lerp(SALES_IN0.clone().add(off), remap(t0, W.appear2 - 0.25, W.end2));
    if (sp) {
      this.put('salesman', sp, -0.5, { expr: 'smug', arms: 'carry', walk: t * 1.9, look: [0.3, 0.05] });
      this.carryCrate('salesman');
    }
  }
  queue(t: number, short = false) {
    // salesman stands behind the cart facing the queue; queue lines up from cart front down the street
    const salesP = CART.clone().add(V(0.0, 0, -0.58));
    const line = (i: number) => i === 0
      ? V(CART.x + 0.05, 0, CART.z + 1.25)
      : V(-0.85 + 0.22 * Math.sin(i * 1.3), 0, CART.z + 0.7 - (i - 1) * 1.1);
    const front: Who[] = ['baker', 'townA', 'kidC', 'townB', 'grocer', 'townC', 'kidA', 'townD', 'kidB', 'girl'];
    front.forEach((w, i) => {
      const p = line(i);
      const tgt = i === 0 ? salesP : CART;
      this.put(w, p, yawTo(p, tgt), { expr: i % 3 === 0 ? 'happy' : 'neutral', look: [0.1, 0.1], arms: i === 0 ? 'point' : 'down', hand: 'L' });
    });
    if (!short)
      this.extras.forEach((e, i) => {
        const p = line(i + front.length);
        e.place(p, yawTo(p, CART) * 0.4, 0.01 * Math.sin(t * 2 + i));
      });
    this.put('salesman', salesP, yawTo(salesP, line(0)), { expr: 'happy', arms: 'hold', hand: 'R' });
    this.jarInHand('salesman', 'R', 1);
    if (!short) this.counterShow(0, -1);
  }
  counterShow(i: number, since: number) {
    this.town.counter.visible = true;
    const m = this.town.counter.material as THREE.MeshStandardMaterial;
    if (m.map !== this.town.counterTex[i]) {
      m.map = this.town.counterTex[i];
      m.needsUpdate = true;
    }
    // the flip: a quick squash of the board as the number changes
    this.town.counter.scale.set(1, since >= 0 && since < 0.12 ? 0.4 + 5 * since : 1, 1);
  }
  quietTown(t: number) {
    const ppl: [Who, THREE.Vector3, number][] = [
      ['townA', V(-1.0, 0, 2.8), 0.5], ['townB', V(-0.35, 0, 3.0), -0.6], ['townC', V(1.2, 0, 1.4), -0.3], ['kidA', V(-1.1, 0, 0.4), 0.3], ['kidB', V(0.25, 0, 0.0), -0.2],
      ['baker', BAKER_OVEN, 0.4], ['grocer', GROCER, -0.9],
    ];
    ppl.forEach(([w, p, yaw], i) => this.put(w, p, yaw, { expr: 'happy', mouth: 'smile', arms: 'down', look: [0, 0.1], tilt: 0.04 * Math.sin(t * 1.2 + i) }));
    this.put('salesman', SALES_BEHIND, 0.1, { expr: 'smug', arms: 'hips' });
    this.ovenFire(t, 0.25);
  }
  antPos(t: number) {
    return V(0.42 - 0.07 * (t - W.soThat), 0.0, 3.02);
  }
  antWalk(t: number) {
    const a = this.ant;
    a.group.visible = true;
    a.group.position.copy(this.antPos(t));
    a.group.rotation.y = -Math.PI / 2;
    // Alternating tripod gait: group A (0, 3, 4) vs group B (1, 2, 5)
    a.legs.forEach((l, i) => {
      const tripod = (i === 0 || i === 3 || i === 4) ? 0 : Math.PI;
      const ph = t * 24 + tripod;
      l.rotation.set(0.35 * Math.sin(ph), 0.25 * Math.cos(ph), 0);
    });
    a.antennae.forEach((antG, i) => {
      antG.rotation.set(0.18 * Math.sin(t * 15 + i * 1.4), 0.14 * Math.cos(t * 11 + i), 0);
    });
    a.group.position.y = 0.002 + 0.0025 * Math.abs(Math.sin(t * 24));
  }
  roosterPose(t: number, q: number) {
    const r = this.rooster;
    const crow = 1 - q;
    const pulse = 0.6 + 0.4 * Math.sin(t * 9);
    r.head.rotation.x = -0.55 * crow * pulse + 0.25 * q;
    r.beakTop.rotation.x = Math.PI / 2 - 0.35 * crow * pulse;
    r.beakBot.rotation.x = Math.PI / 2 + 0.45 * crow * pulse;
    r.group.scale.set(1, 1 + 0.06 * crow * pulse - 0.04 * q, 1);
    r.lids.forEach((l) => (l.rotation.x = q > 0.5 ? -1.9 : -1.4)); // eyes wide open when cut off
  }
  /** the truck in the night street: rolls down to the window and stops (S23); its feet position at t */
  truckTrack(t: number) {
    const z = lerp(4.0, WIN_TARGET.z - 0.9, easeOutCubic(remap(t, W.around - 0.1, W.stops + 0.35)));
    return V(-1.15, 0, z);
  }
  truckRoll(t: number) {
    return -this.truckTrack(t).z / (2 * Math.PI * 0.48);
  }
  truckBed() {
    const p = this.truckTrack(W.idea);
    return V(p.x - 0.15, this.truck.bedTop + 0.22, p.z + 1.0);
  }
  truckAt(p: THREE.Vector3, yaw: number, t: number, roll: number, noise: number, blaring = true) {
    const tr = this.truck;
    tr.group.visible = true;
    tr.group.position.copy(p);
    tr.group.rotation.y = yaw;
    tr.group.position.y = 0.015 * Math.sin(t * 23) * noise;
    tr.wheels.forEach((w) => (w.rotation.x = roll * Math.PI * 2));
    tr.beaters.forEach((b, i) => (b.rotation.z = 0.5 * Math.max(0, Math.sin(t * 16 + i * 1.7)) * noise));
    tr.drums.forEach((d, i) => (d.scale.y = 1 + 2 * Math.max(0, Math.sin(t * 16 + i * 1.7)) * noise));
    tr.head.emissiveIntensity = 2.5;
    this.beams.forEach((b) => (b.visible = true));
    if (blaring) {
      tr.group.updateMatrixWorld(true);
      tr.horns.forEach((h, i) => {
        const wp = new THREE.Vector3(0, 0, i < 3 ? 1.0 : 0.25).applyMatrix4(h.matrixWorld);
        this.rings(wp, t, 0.4, i < 3 ? 1.2 : 0.55, i);
      });
      tr.drums.forEach((d, i) => {
        if (i > 1) return;
        const wp = d.getWorldPosition(new THREE.Vector3()).add(V(0, 0.4, 0));
        this.rings(wp, t, 0.3, 0.9, i + 5);
      });
      tr.whistles.forEach((w, i) => {
        if (i % 2) return;
        const wp = w.getWorldPosition(new THREE.Vector3()).add(V(0, 0.2, 0));
        this.steam(wp, t, -1 - i * 0.2);
      });
    }
  }
  girlRun(t: number) {
    const z = lerp(3.2, -1.2, easeOutCubic(remap(t, W.girlRan, W.told)));
    return V(-1.25, 0, z);
  }
  fleePos(t: number) {
    return V(0.05, 0, lerp(-3.4, -11.4, remap(t, W.man, W.after + 0.3)));
  }

  // ------------------------------------------------ rendering
  private resetProps() {
    this.crate.visible = false;
    this.handJar.visible = false;
    this.coin.visible = false;
    for (const r of this.ringPool) r.visible = false;
    for (const p of this.puffs) p.visible = false;
    for (const g of this.glint) g.visible = false;
    this.ringUsed = 0;
    this.puffUsed = 0;
    this.hushM.visible = false;
    this.fill.intensity = 0;
    this.sun.visible = false;
    this.beams.forEach((b) => (b.visible = false));
    this.truck.group.visible = false;
    this.truck.head.emissiveIntensity = 0.3;
    this.ant.group.visible = false;
    this.town.pile.visible = false;
    (this.town.heroJar.userData.cork as THREE.Mesh).visible = true;
    this.town.winTarget.emissiveIntensity = 0;
    this.counterShow(0, -1);
    this.town.counter.visible = false;
    this.ovenFire(this.curT, 1);
    this.roosterPose(this.curT, 0);
    this.room.lamp.intensity = 3.5;
    this.yard.inLight.intensity = 0;
    this.pal = 0;
    for (const e of this.extras) e.hide();
  }

  private setLook(look: Look, cam: Cam, set: Place) {
    const s = this.scene;
    this.hemi.color.set(look.hemiSky);
    this.hemi.groundColor.set(look.hemiGround);
    this.hemi.intensity = look.hemi;
    s.environment = this.env[look.envKind];
    s.environmentIntensity = look.env;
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
    // the sets: only the one this shot is in
    this.town.group.visible = set === 'town';
    this.rooster.group.visible = set === 'town';
    this.yard.group.visible = set === 'yard';
    this.room.group.visible = set === 'room';
    // night windows glow
    this.town.windows.emissiveIntensity = look.lamp ? 0.1 : 0; // 3 AM: the town asleep, windows dark
    this.applyPalette();
  }

  private aim(q: THREE.PerspectiveCamera, c: Cam) {
    q.fov = c.fov ?? 50;
    q.updateProjectionMatrix();
    q.position.copy(c.pos);
    q.up.set(0, 1, 0);
    q.lookAt(c.tgt);
    if (c.roll) q.rotateZ(c.roll);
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
void easeInCubic;
export const SHOT_LIST = shots;
