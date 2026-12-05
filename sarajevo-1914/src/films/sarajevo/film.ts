// The starter film: one place, one actor, four shots (the first two joined into one camera move), 8.5 s, in a day
// look and a night look (StarterDay and StarterNight run this same file). A TEMPLATE to start a new film from: the machinery is the worked example's
// (films/mill/film.ts) cut to the minimum; the place, the actor and the shots are placeholders.
// Change for your story (marked YOURS): W (your words), the cast in the constructor, the shot list, and the light
// in looks.ts and the sets in world.ts.
// Keep: the Shot fields, the camera helpers, join(), frame()'s motion blur and dissolves, the ink pass and the grade.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, CastSpec, Pose } from '../../engine/cast';
import { Sky } from '../../engine/sky';
import { easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, rng, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { BOMB_HIT, BRIDGE_X, buildWorld, CALENDAR, carPath, CROSSES, CROWN, DEN, HOSPITAL, mapXY, MAP_C, MOON_SKY, PAPER, PRINCIP, QUAY, S_CORNER, S_STOP, SARAJEVO_LL, STOP, THROWER, WAR, WARD, World } from './world';
import { CITY, DEN_LOOK, EnvKind, FIELD_LOOK, Look, LOOKS, Mode, skyLight, STUDY_LOOK, TRIM, WAR_LOOK, WARD_LOOK } from './looks';
import words from './words.json';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const D = 9 / 30; // a dissolve's length: 9 frames (mill round 94: the reference's are 5 to 9)
/** fov is vertical, in degrees. A 9x16 frame is 0.56 as wide as it is tall: line things up in depth, not side by side. */
export interface Cam { pos: THREE.Vector3; tgt: THREE.Vector3; fov?: number; roll?: number }

// ---------------------------------------------------------------- shots
export interface Shot {
  id: string; // a name you'll recognise in the logs
  a: number; // start and end, seconds: always from W
  b: number;
  dissolve?: boolean; // comes in on a dissolve of D (else a cut): keep them for changes of place
  look: Look;
  cam: (t: number) => Cam;
  act?: (t: number, f: Film) => void; // place the cast (f.put) and move anything that moves
  blur?: number; // motion-blur subframes at quality 1 (default 2, raised on fast moves)
  shutter?: number; // in frames; unset = adaptive (blur only on fast moves)
  shutterMax?: number; // a ceiling on the adaptive shutter: a face stays readable through a fast move
  grade?: (t: number) => Partial<Grade>; // on top of the look's grade
  aperture?: number; // depth of field (0, the default, is off); the focus is where the camera aims
  hand?: number; // the handheld wobble's strength (1 = default, 0 = locked off)
  focus?: (t: number) => number; // a focus distance override, metres
  part?: (t: number) => Shot; // set by join(): the part on screen at t, for its look, action, lens and handheld
  mix?: (t: number) => { A: Shot; B: Shot; k: number } | null; // set by join(): inside the move, both parts and how far along
}

// ---------------------------------------------------------------- joins: two shots as one camera move
// The reference's cut rate is usually far under one cut per line (the worked example's reference 5.5 to 21 a minute;
// a starter film that cuts on every line measured 36). A join turns a cut into a camera move: shot A until `at`, then
// a move of `blend` seconds into shot B, the cast switching to B's places at `at`, inside the move's motion blur.
// What reverse-video's cut detector still counts as a cut (all found by measuring, none visible on stills):
// - a move under about 0.7 s (a 0.3 s whip measured as a hard cut): keep `blend` at 0.7 to 1.4 s;
// - the light switching in one frame inside a smooth move: here the whole look blends inside the move (every light,
//   the cast's tint, the fog, bloom, depth of field and the grade), so give each shot its own look freely;
// - someone vanishing in front of the lens when the cast switch: put the same people in both shots, or keep the
//   path clear of them (`lift` cranes the camera over heads on the way);
// - a camera that turns 100 degrees or more: a slid aim point passes under the lens and the move looks at the floor;
//   `turn` turns the camera on the short arc instead. Only where the aims are far apart: turning every join made
//   more hard cuts, not fewer.
// Check a join on the measured render (scripts/cutspots.py on its work folder, or the detector's cut list), never on
// stills: three rounds of a test film "passed" on stills a few frames apart and the detector still counted the cut.
/** Two shots as one camera move into B, centred on `at` (seconds, from W). */
function join(A: Shot, B: Shot, at: number, blend = 0.9, lift = 0, turn = false): Shot {
  const cam = (t: number): Cam => {
    if (t <= at - blend / 2) return A.cam(t);
    if (t >= at + blend / 2) return B.cam(t);
    const k = easeInOutCubic(remap(t, at - blend / 2, at + blend / 2));
    const ca = A.cam(t);
    const cb = B.cam(t);
    const pos = ca.pos.clone().lerp(cb.pos, k);
    pos.y += lift * Math.sin(Math.PI * k); // a crane over heads on the way
    const da = ca.tgt.clone().sub(ca.pos);
    const db = cb.tgt.clone().sub(cb.pos);
    let tgt = ca.tgt.clone().lerp(cb.tgt, k);
    if (turn && da.angleTo(db) > 1.75) {
      // yaw on the short arc, pitch and aim distance, from the moving camera
      const la = da.length();
      const lb = db.length();
      const ya = Math.atan2(da.x, da.z);
      let dy = Math.atan2(db.x, db.z) - ya;
      while (dy > Math.PI) dy -= 2 * Math.PI;
      while (dy < -Math.PI) dy += 2 * Math.PI;
      const yaw = ya + dy * k;
      const pitch = lerp(Math.asin(da.y / la), Math.asin(db.y / lb), k);
      tgt = pos.clone().add(V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(lerp(la, lb, k)));
    }
    return { pos, tgt, fov: lerp(ca.fov ?? 50, cb.fov ?? 50, k), roll: lerp(ca.roll ?? 0, cb.roll ?? 0, k) };
  };
  const mix = (t: number): { A: Shot; B: Shot; k: number } | null => {
    if (Math.abs(t - at) < blend / 2) return { A, B, k: easeInOutCubic(remap(t, at - blend / 2, at + blend / 2)) };
    const x = t < at ? A : B;
    return x.mix ? x.mix(t) : null;
  };
  // a joined shot can join again: part and mix look inside
  const part = (t: number): Shot => {
    const x = t < at ? A : B;
    return x.part ? x.part(t) : x;
  };
  return { ...A, id: `${A.id} + ${B.id}`, b: B.b, dissolve: A.dissolve, cam, part, mix, blur: Math.max(A.blur ?? 2, B.blur ?? 2, 3) };
}
/** Join the shot whose id starts with `id` to the one after it, in place. */
function joinAt(L: Shot[], id: string, at: number, blend = 0.9, lift = 0, turn = false) {
  const i = L.findIndex((x) => x.id.startsWith(id));
  if (i < 0 || i + 1 >= L.length) throw new Error(`starter: no shot "${id}" with a shot after it to join`);
  L.splice(i, 2, join(L[i], L[i + 1], at, blend, lift, turn));
}

// ---------------------------------------------------------------- camera helpers. mill also has bez (a curved move),
// keyPath (one camera through many keyframes) and shake (impacts): copy them from films/mill/film.ts as you need them
/** A straight move from p0 to p1 between times a and b. */
function move(t: number, a: number, b: number, p0: THREE.Vector3, p1: THREE.Vector3, ease = easeInOutCubic) {
  return p0.clone().lerp(p1, ease(remap(t, a, b)));
}
/** A slow gimbal drift: a little life in a camera that would otherwise sit still. */
function drift(p: THREE.Vector3, t: number, k = 1) {
  return p.clone().add(V(noise1(t * 0.6, 11) * 0.03 * k, noise1(t * 0.5, 12) * 0.02 * k, noise1(t * 0.55, 13) * 0.03 * k));
}
/** Handheld: a small aim and roll wobble at 2 to 6 Hz, the same angle near or far. renderShot applies it to every
 *  shot at the shot's `hand` (mill: the reference's frame-to-frame jitter is 0.5 to 2.5% of the frame's width). */
function handheld(c: Cam, t: number, k = 1) {
  const d = c.pos.distanceTo(c.tgt);
  const a = 0.006 * k;
  const yaw = (noise1(t * 2.4, 21) + 0.6 * noise1(t * 5.5, 22)) * a;
  const pitch = (noise1(t * 2.2, 23) + 0.6 * noise1(t * 4.7, 24)) * a * 0.8;
  const fw = c.tgt.clone().sub(c.pos).normalize();
  const r = fw.clone().cross(V(0, 1, 0)).normalize();
  const u = r.clone().cross(fw).normalize();
  c.tgt = c.tgt.clone().addScaledVector(r, yaw * d).addScaledVector(u, pitch * d);
  c.roll = (c.roll ?? 0) + noise1(t * 1.2, 25) * 0.005 * k;
  return c;
}

// ---------------------------------------------------------------- the word times we cut on
const WORDS = words as Word[];
/** When the nth saying of a word starts, in words.json. */
function at(w: string, n = 0) {
  const hit = WORDS.filter((x) => x.w === w)[n];
  if (!hit) throw new Error(`sarajevo: "${w}" (#${n}) is not in words.json: update W in film.ts`);
  return hit.s;
}
const W = {
  open: 0,
  mistake: at('غلطة'), // 1.09: the steering wheel
  lit: at('ولّعت'), // 2.76: the map catches fire
  date: at('28'), // 4.66
  city: at('مدينة'), // 6.98
  ff: at('الأرشيدوق'), // 8.14
  heir: at('ولي'), // 9.63: the crown
  rode: at('ركب'), // 11.67
  wife: at('مع'), // 12.53
  visit: at('في', 1), // 13.47
  one: at('واحد', 1), // 15.45
  bomb: at('قنبلة'), // 15.90
  onCar: at('على'), // 16.09
  but: at('بس'), // 17.04
  fell: at('وقعت'), // 17.60
  ground: at('الأرض'), // 18.04
  boom: at('وانفجرت'), // 18.32
  saved: at('ونجا'), // 19.30
  went: at('راح'), // 20.50
  visits: at('وراح'), // 21.54
  hospital: at('المستشفى'), // 22.40
  back: at('وهو'), // 23.34
  driver: at('السواق'), // 24.62
  wrong: at('غلط'), // 25.12
  instead: at('بدل'), // 26.22
  entered: at('دخل'), // 27.53
  street: at('الشارع'), // 28.99
  found: at('واكتشف'), // 30.08
  stopped: at('فوقف'), // 31.06
  toBack: at('عشان'), // 31.80
  chance: at('والصدفة'), // 32.61
  gavrilo: at('جافريلو'), // 33.66
  youth: at('الشاب'), // 34.75
  stood: at('كان', 1), // 37.01
  shop: at('محل'), // 37.90
  hope: at('وكان'), // 39.52
  left: at('ومشي'), // 40.65
  found2: at('لقى'), // 41.42
  metres: at('مترين'), // 43.02
  pistol: at('طلع'), // 43.61
  fired: at('وضرب'), // 44.51
  bullets: at('رصاصتين'), // 45.38
  first: at('الأولى'), // 46.13
  second: at('والتانية'), // 47.55
  died: at('ماتوا'), // 48.99
  thisMistake: at('الغلطة', 1), // 50.70
  turn: at('لفة'), // 51.63
  spark: at('كانت'), // 52.98
  austria: at('النمسا', 1), // 54.06
  serbia: at('صربيا'), // 55.48
  alliances: at('والتحالفات'), // 56.15
  europe: at('أوروبا'), // 57.23
  ww1: at('وبدأت'), // 58.33
  twenty: at('20'), // 60.21
  dead: at('ماتوا', 1), // 61.23
  oneMistake: at('غلطة', 1), // 62.18
  end: 64.46, // the voice's own length: the film is exactly as long as the narration
};
export const DURATION = W.end;

/** Lip sync on the words (mill's viseme), for a face that says the line. */
function mouth(t: number) {
  for (const x of WORDS) {
    if (t < x.s - 0.03 || t >= x.e) continue;
    const k = Math.floor((t - x.s + 0.03) * 15);
    const h = Math.abs(Math.sin(k * 12.9898 + x.s * 78.233) * 43758.5453) % 1;
    return k === 0 ? 2 : h < 0.4 ? 3 : h < 0.65 ? 2 : h < 0.85 ? 4 : 1;
  }
  return 1;
}

// ---------------------------------------------------------------- the car's place at a time
/** A city look with its shadow box moved to where the shot is (the sun's shadows stay sharp in a small box). */
const city = (cx: number, cz: number, half = 18): Look => ({ ...CITY, shadow: [cx, cz, half] });
/** the car along its route: s from s0 to s1 between times a and b, eased */
function sAt(t: number, a: number, b: number, s0: number, s1: number, ease = (x: number) => x) {
  return lerp(s0, s1, ease(remap(t, a, b)));
}
/** a point in the car's frame (forward +x, up y, right +z) at route distance s */
function carPt(s: number, local: THREE.Vector3) {
  const { p, yaw } = carPath(s);
  return local.clone().applyAxisAngle(V(0, 1, 0), yaw).add(p);
}
/** the bomb's flight: from the thrower's hand onto the folded hood, then off it onto the road */
const HAND = THROWER.clone().add(V(-0.1, 2.25, 0.25));
export function bombAtT(t: number): THREE.Vector3 | null {
  const t0 = W.bomb + 0.05;
  const t1 = at('القنبلة') + 0.02; // it lands on the hood as the second "bomb" is said
  const t2 = W.ground + 0.05;
  if (t < t0 || t > W.boom) return null;
  if (t < t1) {
    const hood = carPt(sAt(t1, W.one, W.saved, 17, 22), V(-2.05, 1.9, 0));
    const k = remap(t, t0, t1);
    const p = HAND.clone().lerp(hood, k);
    p.y += Math.sin(Math.PI * k) * 3.2;
    return p;
  }
  if (t < t2) {
    const hood = carPt(sAt(t1, W.one, W.saved, 17, 22), V(-2.05, 1.9, 0));
    const k = remap(t, t1, t2);
    const p = hood.clone().lerp(BOMB_HIT.clone().setY(0.16), k);
    p.y += Math.sin(Math.PI * k) * 0.8 - 0.0;
    return p;
  }
  return BOMB_HIT.clone().setY(0.16 + Math.max(0, Math.sin((t - t2) * 18)) * 0.06 * Math.exp(-(t - t2) * 6));
}

const CORNER_CAM = (t: number, a: number, b: number): Cam => {
  // high over the corner, looking down on the junction: the turn that was the mistake
  const k = easeInOutSine(remap(t, a, b));
  return { pos: V(lerp(9, 6, k), lerp(24, 19, k), lerp(-12, -9, k)), tgt: V(1.5, 0, 5.5), fov: 46 };
};

/** The shot list. */
function shots(): Shot[] {
  const S: Shot[] = [
    {
      // HOOK: no title, the car already moving into the corner by Schiller's; the camera pushes in low on the cobbles
      id: '01 hook: the car comes to the corner',
      a: W.open, b: W.mistake, look: city(3, 4),
      hand: 0.6,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.open, W.mistake + 0.2));
        const car = carPath(sAt(t, W.open, W.mistake, S_CORNER - 9, S_CORNER - 3)).p;
        return { pos: V(lerp(-3.2, -2.2, k), lerp(0.45, 0.6, k), lerp(-4.6, -3.8, k)), tgt: car.clone().add(V(-1.0, lerp(2.6, 2.0, k), 1.0)), fov: lerp(54, 44, k) };
      },
      act: (t, f) => f.ride(sAt(t, W.open, W.mistake, S_CORNER - 9, S_CORNER - 3), 0, t),
    },
    {
      // macro: the steering wheel swings right, the driver's white gloves on it
      id: '02 macro: the wheel turns',
      a: W.mistake, b: W.lit, look: { ...city(1, 3, 6), ink: 0.45 },
      aperture: 3, shutterMax: 0.3,
      cam: (t) => {
        const s = sAt(t, W.mistake, W.lit, S_CORNER - 3, S_CORNER + 4);
        const k = remap(t, W.mistake, W.lit);
        return { pos: carPt(s, V(lerp(1.45, 1.3, k), lerp(2.3, 2.2, k), lerp(0.75, 0.6, k))), tgt: carPt(s, V(0.6, 1.55, 0.4)), fov: 44 };
      },
      act: (t, f) => {
        const s = sAt(t, W.mistake, W.lit, S_CORNER - 3, S_CORNER + 4);
        f.ride(s, -2.4 * easeInOutSine(remap(t, W.mistake + 0.15, W.lit - 0.2)), t);
      },
    },
    {
      // the map of Europe: a spark at Sarajevo and the fire runs over the countries; the camera rises (scale)
      id: '03 crane up: the world catches fire',
      a: W.lit, b: W.date, look: STUDY_LOOK,
      hand: 0.5,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.lit, W.date + 0.3));
        const sj = mapXY(...SARAJEVO_LL);
        return { pos: sj.clone().add(V(lerp(0.3, 0.4, k), lerp(0.45, 3.0, k), lerp(0.9, 2.6, k))), tgt: sj.clone().lerp(MAP_C, k * 0.7), fov: lerp(44, 56, k) };
      },
      act: (t, f) => f.mapFire(t, W.lit, W.lit + 0.25, W.date - 0.3),
    },
    {
      // macro on the date: the calendar on the wall, a push in
      id: '04 macro: 28 June 1914',
      a: W.date, b: W.city, look: STUDY_LOOK,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.date, W.city));
        return { pos: CALENDAR.clone().add(V(lerp(0.4, 0.12, k), lerp(-0.2, -0.02, k), lerp(2.3, 1.45, k))), tgt: CALENDAR.clone().add(V(0, -0.02, 0)), fov: 44 };
      },
    },
    {
      // wide: Sarajevo, from over the river: the bridge, the quay, the houses, the hills, a gentle crane down
      id: '05 wide: the city',
      a: W.city, b: W.ff, look: city(-5, 0, 30),
      hand: 0.4,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.city, W.ff + 0.3));
        return { pos: V(lerp(8, 5, k), lerp(23, 19, k), lerp(-31, -29, k)), tgt: V(-9, lerp(1, 0, k), 8), fov: 56 };
      },
      act: (t, f) => f.crowdOn(),
    },
    {
      // the archduke stands in the car: low angle, pushing in, the plume against the sky
      id: '06 low: the archduke',
      a: W.ff, b: W.heir, look: city(56, 1),
      aperture: 2,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.ff, W.heir));
        const hd = carPt(0, V(-1.15, 0, 0.0)).add(V(0, 2.2, 0));
        return { pos: hd.clone().add(V(lerp(-4.0, -3.0, k), lerp(-1.7, -1.5, k), lerp(-4.2, -3.2, k))), tgt: hd.clone().add(V(0, 0.15, 0)), fov: 44 };
      },
      act: (t, f) => {
        f.ride(0, 0, t, { ffStand: true, ff: { face: 'smug', arms: 'hips', armsFrom: 'down', armsK: smoothstep(W.ff, W.ff + 0.4, t), turn: -0.3 } });
        f.crowdOn();
      },
    },
    {
      // macro: the crown of the heir on its cushion, the black and yellow flag rippling behind; a slow orbit
      id: '07 macro: the crown (heir to the empire)',
      a: W.heir, b: W.rode, look: STUDY_LOOK,
      aperture: 2.5,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.heir, W.rode));
        const a = lerp(-0.5, 0.15, k);
        const d = lerp(1.3, 0.95, k);
        return { pos: CROWN.clone().add(V(Math.sin(a) * d, lerp(0.35, 0.22, k), Math.cos(a) * d)), tgt: CROWN.clone().add(V(0, 0.16, 0)), fov: 40 };
      },
    },
    {
      // he rides in the open car: a track alongside on the quay
      id: '08 track: the open car',
      a: W.rode, b: W.wife, look: city(55, 1),
      hand: 0.7,
      cam: (t) => {
        const s = sAt(t, W.rode, W.visit, 0, 4);
        const c = carPath(s).p;
        return { pos: c.clone().add(V(-1.0, 1.9, -5.2)), tgt: c.clone().add(V(0.4, 1.35, 0)), fov: 46 };
      },
      act: (t, f) => {
        f.ride(sAt(t, W.rode, W.visit, 0, 4), 0, t, { ff: { face: 'smug', arms: 'wave', phase: t * 0.8, turn: -0.4 }, sophie: { face: 'neutral', turn: -0.3 } });
        f.crowdOn();
      },
    },
    {
      // Sophie: closer, she smiles and waves
      id: '09 close: Sophie',
      a: W.wife, b: W.visit, look: city(53, 1),
      aperture: 2.5, shutterMax: 0.25,
      cam: (t) => {
        const s = sAt(t, W.rode, W.visit, 0, 4);
        return { pos: carPt(s, V(-0.4, 1.9, -2.0)), tgt: carPt(s, V(-1.18, 1.7, -0.36)), fov: 40 };
      },
      act: (t, f) => {
        f.ride(sAt(t, W.rode, W.visit, 0, 4), 0, t, { ff: { face: 'smug', arms: 'wave', phase: t * 0.8, turn: -0.4 }, sophie: { face: 'laugh', arms: 'wave', phase: t * 0.9, turn: -0.3, emanata: 0.6 } });
        f.crowdOn();
      },
    },
    {
      // the official visit: the crowd along the river wall waving flags, the car coming past behind them, morning sun
      id: '10 crowd: the official visit',
      a: W.visit, b: W.one, look: city(48, -2),
      hand: 0.8,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.visit, W.one));
        return { pos: V(lerp(40, 41.5, k), 1.55, -2.4), tgt: V(lerp(52, 51, k), 1.5, -1.6), fov: 52 };
      },
      act: (t, f) => {
        f.ride(sAt(t, W.visit, W.one, 8, 16), 0, t, { ff: { face: 'smug', arms: 'wave', phase: t * 0.8, turn: 0.3 }, sophie: { face: 'smug', turn: 0.3 } });
        f.crowdOn();
      },
    },
    {
      // one of them throws: a push in on him at the river wall, the bomb cocked back, then thrown
      id: '11 push in: the thrower',
      a: W.one, b: W.onCar, look: city(41, -2, 10),
      aperture: 2,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.one, W.onCar + 0.2));
        const hd = THROWER.clone().add(V(0, 1.4, 0));
        return { pos: hd.clone().add(V(lerp(-2.6, -1.7, k), lerp(0.1, 0.05, k), lerp(2.6, 1.8, k))), tgt: hd.clone().add(V(0.2, 0.1, 0)), fov: 46 };
      },
      act: (t, f) => {
        f.ride(sAt(t, W.one, W.saved, 17, 22), 0, t);
        f.put('thrower', THROWER, { face: t < W.bomb ? 'angry' : 'determined', arms: 'throw', phase: smoothstep(W.bomb - 0.05, W.bomb + 0.12, t), turn: 0.5, flush: t < W.bomb + 0.2 ? smoothstep(W.one, W.one + 0.35, t) : 0, flushColor: '#d8343a', emanata: 1 });
        f.crowdOn();
      },
    },
    {
      // the bomb flies: the camera follows it from the wall over the road onto the car
      id: '12 track: the bomb in the air',
      a: W.onCar, b: W.but, look: city(42, 0, 12),
      shutterMax: 0.4,
      cam: (t) => {
        const b = bombAtT(t) ?? HAND;
        return { pos: b.clone().add(V(-3.0, 0.9, -2.4)), tgt: b.clone().lerp(carPt(sAt(t, W.one, W.saved, 17, 22), V(-1.5, 1.5, 0)), 0.12), fov: 50 };
      },
      act: (t, f) => {
        f.ride(sAt(t, W.one, W.saved, 17, 22), 0, t, { ff: { face: 'neutral', turn: 0.4 }, sophie: { face: 'neutral', turn: 0.2 } });
        f.bombShow(t);
        f.crowdOn();
      },
    },
    {
      // but: it bounces off the folded hood and drops to the road behind (crane down), then it goes off
      id: '13 crane down: the bomb falls and blows up behind them',
      a: W.but, b: W.saved, look: city(42, 1, 12),
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.but, W.ground + 0.1));
        const c: Cam = { pos: V(lerp(47.5, 49.5, k), lerp(6.5, 2.4, k), lerp(-3.5, -7.5, k)), tgt: V(lerp(43, 41.5, k), lerp(1.8, 1.2, k), 1.4), fov: lerp(44, 56, k) };
        if (t > W.boom) {
          const e = Math.exp(-(t - W.boom) * 4) * 0.22;
          c.pos = c.pos.clone().add(V(noise1(t * 30, 1) * e, noise1(t * 30, 2) * e, 0));
        }
        return c;
      },
      act: (t, f) => {
        f.ride(sAt(t, W.one, W.saved, 17, 22), 0, t, { ff: { face: t > W.boom ? 'shock' : 'neutral', turn: 0.4, emanata: t > W.boom ? 1 : 0 }, sophie: { face: t > W.boom ? 'shock' : 'neutral', turn: 0.3 } });
        f.bombShow(t);
        f.boom(t);
        f.crowdOn();
      },
    },
    {
      // he survived: a close-up, the smoke behind him, worry melting into relief
      id: '14 close: the archduke unhurt',
      a: W.saved, b: W.went, look: city(38, 1, 10),
      aperture: 2.5, shutterMax: 0.25,
      cam: (t) => {
        const s = sAt(t, W.saved, W.went, 22, 23.5);
        const k = easeOutCubic(remap(t, W.saved, W.went));
        return { pos: carPt(s, V(lerp(0.9, 0.5, k), 1.95, lerp(1.9, 1.5, k))), tgt: carPt(s, V(-1.18, 1.75, 0.36)), fov: 40 };
      },
      act: (t, f) => {
        const s = sAt(t, W.saved, W.went, 22, 23.5);
        f.ride(s, 0, t, { ff: { face: t < W.saved + 0.5 ? 'worried' : 'smug', turn: 0.5, emanata: t < W.saved + 0.5 ? 1 : 0 }, sophie: { face: 'worried', turn: 0.4 } });
        f.boom(t);
      },
    },
    {
      // he carried on with his day: the car drives off down the quay, the smoke behind
      id: '15 wide: the car drives on',
      a: W.went, b: W.visits, look: city(30, 1, 20),
      hand: 0.6,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.went, W.visits));
        return { pos: V(lerp(44, 42, k), lerp(2.6, 3.4, k), lerp(4.6, 5.0, k)), tgt: carPath(sAt(t, W.went, W.visits, 24, 32)).p.add(V(0, 1.2, 0)), fov: 46 };
      },
      act: (t, f) => {
        f.ride(sAt(t, W.went, W.visits, 24, 32), 0, t, { ff: { face: 'smug', turn: -0.2 }, sophie: { face: 'neutral' } });
        f.boom(t);
        f.crowdOn();
      },
    },
    {
      // the ward: he stands by the bed of a wounded officer
      id: '16 the ward: visiting the wounded',
      a: W.visits, b: W.hospital, look: WARD_LOOK,
      aperture: 1.5,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.visits, W.hospital));
        return { pos: WARD.clone().add(V(lerp(2.4, 1.9, k), 1.55, lerp(1.6, 0.9, k))), tgt: WARD.clone().add(V(0.5, 1.0, -3.6)), fov: 46 };
      },
      act: (t, f) => {
        f.put('wounded', WARD.clone().add(V(0.2, 0.18, -4.1)), { face: 'worried', arms: 'down', turn: 0.3 });
        f.put('ff', WARD.clone().add(V(1.35, 0, -3.3)), { face: 'worried', arms: 'cross', turn: -0.6, look: -0.6 });
      },
    },
    {
      // the hospital: a white house with a red cross; the car waits, then pulls away
      id: '17 wide: the hospital, and back',
      a: W.hospital, b: W.driver, look: { ...CITY, shadow: [HOSPITAL.x, HOSPITAL.z + 8, 22] },
      hand: 0.5,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.hospital, W.driver));
        return { pos: HOSPITAL.clone().add(V(lerp(8, 5, k), lerp(2.2, 2.8, k), lerp(26, 25, k))), tgt: HOSPITAL.clone().add(V(lerp(-1, -4, k), 4.2, 6)), fov: 52 };
      },
      act: (t, f) => {
        const x = lerp(4, -10, easeInOutSine(remap(t, W.back, W.driver + 0.6)));
        f.rideAt(HOSPITAL.clone().add(V(x, 0, 15.5)), Math.PI, x, 0, t, { ff: { face: 'neutral', turn: 0.2 }, sophie: { face: 'neutral' } });
      },
    },
    {
      // the driver, close: a calm face, gloves on the wheel
      id: '18 close: the driver',
      a: W.driver, b: W.wrong, look: city(10, 1, 10),
      aperture: 2.5, shutterMax: 0.25,
      cam: (t) => {
        const s = sAt(t, W.driver, W.wrong, S_CORNER - 12, S_CORNER - 9);
        return { pos: carPt(s, V(0.7, 1.95, 1.75)), tgt: carPt(s, V(0.32, 1.68, 0.4)), fov: 40 };
      },
      act: (t, f) => f.ride(sAt(t, W.driver, W.wrong, S_CORNER - 12, S_CORNER - 9), 0, t, { driver: { face: 'neutral', arms: 'wheel', turn: 0.3 } }),
    },
    {
      // the wrong turn, seen from high over the corner
      id: '19 high: the wrong turn',
      a: W.wrong, b: W.instead, look: city(2, 4, 16),
      hand: 0.4,
      cam: (t) => CORNER_CAM(t, W.wrong, W.instead),
      act: (t, f) => {
        f.ride(sAt(t, W.wrong, W.instead, S_CORNER - 4, S_CORNER + 6), 0, t);
        f.crowdOn();
      },
    },
    {
      // instead of going straight on: low on the quay, the long straight road west, empty (the right way)
      id: '20 push: the straight road',
      a: W.instead, b: W.entered, look: city(-12, 1, 20),
      hand: 0.6,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.instead, W.entered));
        return { pos: V(lerp(-2, -6, k), 1.2, 0.8), tgt: V(lerp(-30, -34, k), 1.4, 0.6), fov: 46 };
      },
      act: (t, f) => f.crowdOn(),
    },
    {
      // he turned into Franz Joseph street: the street sign, the car swinging in past it
      id: '21 low: into Franz Joseph street',
      a: W.entered, b: W.street, look: city(2, 8, 14),
      aperture: 0,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.entered, W.street));
        return { pos: V(lerp(-3.0, -2.6, k), lerp(1.0, 1.15, k), lerp(12.5, 11.5, k)), tgt: V(lerp(3.2, 1.0, k), lerp(2.4, 1.3, k), lerp(8.6, 6.0, k)), fov: 54 };
      },
      act: (t, f) => {
        f.ride(sAt(t, W.entered, W.street, S_CORNER + 0.5, S_CORNER + 10), 0, t);
        f.crowdOn();
      },
    },
    {
      // the wrong street: from behind, low, pushing in after the car in the narrow street
      id: '22 push in: the wrong street',
      a: W.street, b: W.found, look: city(1, 14, 14),
      hand: 0.8,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.street, W.found));
        const c = carPath(sAt(t, W.street, W.found, S_STOP - 5, S_STOP - 1.2)).p;
        return { pos: V(lerp(-1.5, -1.0, k), lerp(1.4, 1.6, k), c.z - lerp(7.5, 5.5, k)), tgt: c.clone().add(V(0.3, 1.4, 1.5)), fov: 46 };
      },
      act: (t, f) => f.ride(sAt(t, W.street, W.found, S_STOP - 5, S_STOP - 1.2), 0, t, { driver: { face: 'neutral', arms: 'wheel' } }),
    },
    {
      // he finds the mistake: the driver's face, a shock
      id: '23 close: the driver sees the mistake',
      a: W.found, b: W.stopped, look: city(1, 13, 8),
      aperture: 2.5, shutterMax: 0.25,
      cam: (t) => {
        const s = sAt(t, W.found, W.stopped, S_STOP - 1.2, S_STOP - 0.3);
        const k = easeOutCubic(remap(t, W.found, W.stopped));
        return { pos: carPt(s, V(0.7, 1.95, lerp(1.9, 1.5, k))), tgt: carPt(s, V(0.32, 1.68, 0.4)), fov: 40 };
      },
      act: (t, f) => f.ride(sAt(t, W.found, W.stopped, S_STOP - 1.2, S_STOP - 0.3), 0, t, { driver: { face: 'shock', arms: 'wheel', turn: -0.5, emanata: smoothstep(W.found, W.found + 0.25, t), flush: smoothstep(W.found + 0.1, W.found + 0.6, t), flushColor: '#8a5ad0' }, ff: { face: 'worried', turn: -0.2 } }),
    },
    {
      // he stops the car to back up: low on the cobbles at the front wheel, it rolls to a halt
      id: '24 macro: the wheel stops',
      a: W.stopped, b: W.chance, look: city(1, 14, 6),
      aperture: 2,
      cam: (t) => {
        const w = carPt(S_STOP, V(1.55, 0.46, -0.86));
        const k = easeOutCubic(remap(t, W.stopped, W.chance));
        return { pos: w.clone().add(V(lerp(1.9, 1.6, k), lerp(0.25, 0.35, k), lerp(1.0, 0.8, k))), tgt: w.clone().add(V(0, 0.1, 0.3)), fov: 44 };
      },
      act: (t, f) => {
        const s = t < W.toBack ? sAt(t, W.stopped, W.toBack, S_STOP - 0.3, S_STOP, easeOutCubic) : S_STOP - 0.25 * smoothstep(W.toBack + 0.2, W.chance, t);
        f.ride(s, 0, t);
        f.put('princip', PRINCIP.clone().setY(0.16), { face: 'sleepy', arms: 'down', turn: -0.4 });
      },
    },
    {
      // the strange chance: wide on Schiller's corner, the car stopped right at the shop; a crane down
      id: '25 crane down: Schiller\'s corner',
      a: W.chance, b: W.gavrilo, look: city(2, 12, 12),
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.chance, W.gavrilo + 0.2));
        return { pos: V(lerp(-2.8, -2.6, k), lerp(9, 4.5, k), lerp(4.5, 5.5, k)), tgt: V(2.2, lerp(2.0, 2.2, k), 13.2), fov: 50 };
      },
      act: (t, f) => {
        f.ride(S_STOP - 0.25, 0, t, { ff: { face: 'neutral', turn: 0.5 }, sophie: { face: 'neutral', turn: 0.4 }, driver: { face: 'worried', arms: 'wheel' } });
        f.put('princip', PRINCIP.clone().setY(0.16), { face: 'sleepy', arms: 'down', turn: -0.4 });
      },
    },
    {
      // Gavrilo Princip: a push in on him in front of the shop
      id: '26 push in: Gavrilo Princip',
      a: W.gavrilo, b: W.youth, look: city(3, 13, 6),
      aperture: 2,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.gavrilo, W.youth));
        const hd = PRINCIP.clone().add(V(0, 1.5, 0));
        return { pos: hd.clone().add(V(lerp(-2.6, -1.7, k), lerp(-0.1, 0, k), lerp(-1.4, -0.9, k))), tgt: hd.clone().add(V(0, 0.05, 0)), fov: 44 };
      },
      act: (t, f) => {
        f.ride(S_STOP - 0.25, 0, t);
        f.put('princip', PRINCIP.clone().setY(0.16), { face: 'determined', arms: 'down', turn: -0.5, look: -0.5 });
      },
    },
    {
      // one of the plotters: on a dissolve (a step back in time), the dark room, a candle, pistols and bombs on the table
      id: '27 dissolve: the plotters',
      a: W.youth, b: W.stood, look: DEN_LOOK, dissolve: true,
      hand: 0.5,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.youth, W.stood));
        return { pos: DEN.clone().add(V(lerp(0.4, 0.2, k), lerp(1.9, 1.7, k), lerp(2.4, 1.8, k))), tgt: DEN.clone().add(V(0, 1.15, -0.7)), fov: 48 };
      },
      act: (t, f) => {
        f.put('princip', DEN.clone().add(V(0, 0, -1.6)), { face: 'angry', arms: 'cross', turn: 0.1, flush: 0 });
        f.put('consp1', DEN.clone().add(V(-1.15, 0, -1.3)), { face: 'determined', arms: 'point', turn: 0.4 });
        f.put('consp2', DEN.clone().add(V(1.2, 0, -1.25)), { face: 'smirk', arms: 'hips', turn: -0.4 });
      },
    },
    {
      // he stood in front of a grocer's in that same street: a dissolve back, low, the SCHILLER sign over him
      id: '28 low: in front of the shop',
      a: W.stood, b: W.hope, look: city(3, 13, 8), dissolve: true,
      hand: 0.6,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.stood, W.hope));
        return { pos: V(lerp(-0.9, -0.6, k), lerp(0.7, 0.8, k), lerp(9.8, 10.4, k)), tgt: V(3.3, lerp(2.1, 2.5, k), lerp(14.2, 14.4, k)), fov: 50 };
      },
      act: (t, f) => f.put('princip', PRINCIP.clone().setY(0.16).add(V(0, 0, 0.8)), { face: 'neutral', arms: 'hips', turn: -0.5 }),
    },
    {
      // he'd given up and walked off: his head down, he walks away along the pavement
      id: '29 track: he gives up',
      a: W.hope, b: W.found2, look: city(3, 15, 8),
      hand: 0.8,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.hope, W.found2));
        return { pos: V(lerp(-0.6, -0.4, k), 1.4, lerp(11.4, 13.8, k)), tgt: V(3.0, 1.1, lerp(14.6, 17.0, k)), fov: 48 };
      },
      act: (t, f) => {
        const k = easeInOutSine(remap(t, W.left - 0.1, W.found2));
        const walking = k > 0 && k < 1;
        f.put('princip', PRINCIP.clone().setY(0.16).add(V(0, 0, 0.8 + 2.2 * k)), { face: 'sleepy', arms: 'down', turn: walking ? 0.6 : -0.3, walk: walking ? t * 1.6 : undefined, lean: 0.05, emanata: 0 });
      },
    },
    {
      // and found the car stopped right in front of him: over his shoulder, a push in on the archduke and Sophie
      id: '30 over the shoulder: the car in front of him',
      a: W.found2, b: W.metres, look: city(2, 13, 8),
      aperture: 1.5,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.found2, W.metres));
        return { pos: V(lerp(3.9, 3.8, k), lerp(1.8, 1.75, k), lerp(16.6, 15.8, k)), tgt: carPt(S_STOP - 0.25, V(-1.0, 1.6, 0)), fov: lerp(50, 42, k) };
      },
      act: (t, f) => {
        f.ride(S_STOP - 0.25, 0, t, { ff: { face: 'neutral', turn: 0.6 }, sophie: { face: 'neutral', turn: 0.6 }, driver: { face: 'worried', arms: 'wheel' } });
        f.put('princip', PRINCIP.clone().setY(0.16).add(V(0.15, 0, 1.0)), { face: 'shock', arms: 'down', turn: -0.6, look: -0.7 });
      },
    },
    {
      // macro: two metres, a tape across the cobbles from his shoes to the car
      id: '31 macro: two metres',
      a: W.metres, b: W.pistol, look: city(2, 13, 5),
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.metres, W.pistol));
        const m = PRINCIP.clone().add(V(-1.25, 0.2, 0));
        return { pos: m.clone().add(V(lerp(0.3, 0.2, k), lerp(1.3, 1.1, k), lerp(-1.6, -1.3, k))), tgt: m, fov: 44 };
      },
      act: (t, f) => {
        f.ride(S_STOP - 0.25, 0, t);
        f.put('princip', PRINCIP.clone().setY(0.16), { face: 'determined', arms: 'down', turn: -0.6 });
        f.world.tape.visible = true;
      },
    },
    {
      // he takes out the pistol: close on his hand, the gun comes up
      id: '32 macro: the pistol',
      a: W.pistol, b: W.fired, look: city(3, 13, 5),
      aperture: 2.5, shutterMax: 0.3,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.pistol, W.fired));
        const hnd = PRINCIP.clone().add(V(-0.3, 1.12, 0));
        return { pos: hnd.clone().add(V(lerp(0.1, -0.05, k), lerp(0.05, 0.1, k), lerp(-2.0, -1.65, k))), tgt: hnd.clone().add(V(-0.05, 0.05, 0)), fov: 42 };
      },
      act: (t, f) => {
        f.ride(S_STOP - 0.25, 0, t);
        f.put('princip', PRINCIP.clone().setY(0.16), { face: 'angry', arms: 'gun', armsFrom: 'down', armsK: smoothstep(W.pistol + 0.05, W.pistol + 0.45, t), turn: 0.8, flush: 0.6, flushColor: '#d8343a' });
      },
    },
    {
      // and fired: the shot from the side, two flashes
      id: '33 side: he fires',
      a: W.fired, b: W.bullets, look: city(2, 13, 6),
      shutterMax: 0.25,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.fired, W.bullets));
        return { pos: V(lerp(2.9, 2.7, k), lerp(1.5, 1.45, k), lerp(8.6, 9.2, k)), tgt: V(lerp(2.0, 2.1, k), 1.35, 14.0), fov: 50 };
      },
      act: (t, f) => {
        f.ride(S_STOP - 0.25, 0, t, { ff: { face: t > W.fired + 0.15 ? 'shock' : 'neutral', turn: 0.6, emanata: t > W.fired + 0.15 ? 1 : 0 }, sophie: { face: t > W.fired + 0.5 ? 'shock' : 'neutral', turn: 0.6 } });
        const kick = [W.fired + 0.08, W.fired + 0.48].map((x) => Math.max(0, 1 - Math.abs(t - x) / 0.09));
        f.put('princip', PRINCIP.clone().setY(0.16), { face: 'angry', arms: 'gun', phase: Math.max(...kick) * 0.5, turn: 0.8, flush: 0.8, flushColor: '#d8343a', emanata: 1 });
        f.muzzleAt(Math.max(...kick));
      },
    },
    {
      // two bullets: macro on the two brass cases bouncing on the pavement
      id: '34 macro: two bullets',
      a: W.bullets, b: W.first, look: city(3, 13, 4),
      aperture: 3,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.bullets, W.first));
        const c = PRINCIP.clone().add(V(-0.45, 0.2, -0.1));
        return { pos: c.clone().add(V(lerp(0.35, 0.28, k), lerp(0.16, 0.12, k), lerp(0.42, 0.32, k))), tgt: c.clone().add(V(0.03, 0, 0.02)), fov: 40 };
      },
      act: (t, f) => {
        const u = t - W.bullets;
        f.world.casings.children.forEach((m, i) => {
          const b = Math.max(0, u - i * 0.12);
          (m as THREE.Mesh).position.y = 0.012 + Math.abs(Math.sin(b * 9)) * 0.08 * Math.exp(-b * 4);
        });
        f.put('princip', PRINCIP.clone().setY(0.16), { face: 'angry', arms: 'gun', turn: -0.8 });
      },
    },
    {
      // the first in the archduke's neck: his face, close, the shock, a push in
      id: '35 close: the archduke is hit',
      a: W.first, b: W.second, look: city(1, 13, 6),
      aperture: 2.5, shutterMax: 0.25,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.first, W.second));
        return { pos: carPt(S_STOP - 0.25, V(lerp(0.4, 0.0, k), 1.9, lerp(1.6, 1.25, k))), tgt: carPt(S_STOP - 0.25, V(-1.18, 1.72, 0.36)), fov: 40 };
      },
      act: (t, f) => f.ride(S_STOP - 0.25, 0, t, { ff: { face: 'shock', turn: 0.4, emanata: 1, flush: smoothstep(W.first, W.second, t) * 0.8, flushColor: '#b8c8d8', tilt: 0.12 }, sophie: { face: 'shock', turn: 0.4 } }),
    },
    {
      // the second in Sophie's stomach: her face, close
      id: '36 close: Sophie is hit',
      a: W.second, b: W.died, look: city(1, 13, 6),
      aperture: 2.5, shutterMax: 0.25,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.second, W.died));
        return { pos: carPt(S_STOP - 0.25, V(lerp(0.4, 0.0, k), 1.9, lerp(-1.6, -1.25, k))), tgt: carPt(S_STOP - 0.25, V(-1.18, 1.7, -0.36)), fov: 40 };
      },
      act: (t, f) => f.ride(S_STOP - 0.25, 0, t, { ff: { face: 'sleepy', turn: 0.3, tilt: 0.3 }, sophie: { face: 'shock', turn: -0.4, emanata: 1, flush: smoothstep(W.second, W.died, t) * 0.8, flushColor: '#b8c8d8' } }),
    },
    {
      // both died that day: the plumed helmet tumbles off onto the cobbles (crane down), and lies there
      id: '37 crane down: the helmet falls',
      a: W.died, b: W.thisMistake, look: city(1, 13, 6),
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.died, W.died + 1.0));
        const g = carPt(S_STOP - 0.25, V(-1.0, 0, 1.45));
        return { pos: g.clone().add(V(lerp(-1.8, -1.2, k), lerp(3.2, 0.55, k), lerp(-1.2, -1.4, k))), tgt: g.clone().add(V(0, lerp(1.4, 0.05, k), 0)), fov: 46 };
      },
      act: (t, f) => {
        f.ride(S_STOP - 0.25, 0, t, { ff: { face: 'sleepy', turn: 0.3, tilt: 0.4, noHat: t > W.died + 0.05 }, sophie: { face: 'sleepy', turn: -0.3, tilt: -0.3 } });
        f.helmetFall(t, W.died + 0.05, W.died + 0.75);
      },
    },
    {
      // the montage: that mistake, the turn, from high again (the callback to the turn)
      id: '38 high again: the turn',
      a: W.thisMistake, b: W.turn, look: city(2, 4, 16),
      hand: 0.4,
      cam: (t) => CORNER_CAM(t, W.thisMistake, W.turn),
      act: (t, f) => f.ride(sAt(t, W.thisMistake, W.turn, S_CORNER - 1, S_CORNER + 5), 0, t),
    },
    {
      // one wrong turn of the wheel (the callback to the opening macro)
      id: '39 macro again: the wheel',
      a: W.turn, b: W.spark, look: { ...city(1, 3, 6), ink: 0.45 },
      aperture: 3, shutterMax: 0.3,
      cam: (t) => {
        const s = sAt(t, W.turn, W.spark, S_CORNER - 2, S_CORNER + 5);
        return { pos: carPt(s, V(1.3, 2.2, 0.6)), tgt: carPt(s, V(0.6, 1.55, 0.4)), fov: 42 };
      },
      act: (t, f) => f.ride(sAt(t, W.turn, W.spark, S_CORNER - 2, S_CORNER + 5), -2.4 * easeInOutSine(remap(t, W.turn, W.spark - 0.3)), t),
    },
    {
      // was the spark: macro, a spark drops onto Sarajevo's pin on the map and flares (crane down onto it)
      id: '40 macro: the spark',
      a: W.spark, b: W.austria, look: STUDY_LOOK,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.spark, W.austria));
        const sj = mapXY(...SARAJEVO_LL);
        return { pos: sj.clone().add(V(0.25, lerp(1.0, 0.45, k), lerp(0.65, 0.5, k))), tgt: sj.clone().add(V(0, 0.12, 0)), fov: 40 };
      },
      act: (t, f) => f.mapFire(t, W.spark + 0.3, 99, 99, true),
    },
    {
      // Austria declared war on Serbia: the newspaper, a push in on the headline
      id: '41 macro: war declared',
      a: W.austria, b: W.serbia, look: STUDY_LOOK,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.austria, W.serbia));
        return { pos: PAPER.clone().add(V(lerp(0.2, 0.08, k), lerp(1.45, 1.1, k), lerp(0.85, 0.6, k))), tgt: PAPER.clone().add(V(0, 0, -0.04)), fov: 46 };
      },
    },
    {
      // Serbia, then the alliances drag all Europe in: the countries rise and turn to two colours; a crane up to the
      // whole map
      id: '42 crane up: the alliances drag Europe in',
      a: W.serbia, b: W.ww1, look: STUDY_LOOK,
      hand: 0.5,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.serbia, W.ww1 + 0.2));
        const sj = mapXY(...SARAJEVO_LL);
        return { pos: sj.clone().add(V(lerp(0.4, 0.2, k), lerp(0.9, 3.6, k), lerp(1.2, 2.3, k))), tgt: sj.clone().lerp(MAP_C.clone().add(V(0.2, 0, -0.3)), k), fov: lerp(44, 56, k) };
      },
      act: (t, f) => {
        f.mapWar(t);
        f.mapFire(t, W.serbia, W.alliances, W.ww1, false, true);
      },
    },
    {
      // the First World War: the trench, soldiers in steel helmets, smoke and fire over the mud; a low track
      id: '43 wide: the war',
      a: W.ww1, b: W.twenty, look: WAR_LOOK,
      hand: 1.2,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.ww1, W.twenty));
        return { pos: WAR.clone().add(V(lerp(-3, 1, k), 1.9, 4.2)), tgt: WAR.clone().add(V(lerp(-1, 3, k), 1.3, -10)), fov: 50 };
      },
      act: (t, f) => {
        f.world.warSmoke.update(t - W.ww1 + 2.0);
        f.put('soldier1', WAR.clone().add(V(-1.0, 0.05, 0.4)), { face: 'worried', arms: 'down', turn: 0.3, emanata: 1 });
        f.put('soldier2', WAR.clone().add(V(1.6, 0.05, -0.2)), { face: 'determined', arms: 'point', turn: -0.3 });
        f.put('soldier3', WAR.clone().add(V(4.0, 0.05, 0.3)), { face: 'shock', arms: 'up', turn: -0.4, emanata: 1 });
      },
    },
    {
      // 20 million: macro on the number cut in the stone, pulling back to show the crosses behind it
      id: '44 macro: 20 million',
      a: W.twenty, b: W.dead, look: FIELD_LOOK,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.twenty, W.dead));
        return { pos: CROSSES.clone().add(V(lerp(-0.2, -1.4, k), lerp(1.5, 3.0, k), lerp(3.1, 6.5, k))), tgt: CROSSES.clone().add(V(0, lerp(1.5, 1.2, k), 0)), fov: 46 };
      },
    },
    {
      // the end: back to the corner of the opening, the car gone, the helmet left on the cobbles; the camera rises
      // over the corner, the bridge and the river to the whole town (crane up for scale), held to the last word
      id: '45 end: the corner, held',
      a: W.dead, b: W.end, look: city(-3, 4, 30),
      hand: 0.3,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.dead, W.end - 0.6));
        const g = STOP.clone().add(V(-0.4, 0, 1.4));
        return { pos: V(lerp(-1.6, -7, k), lerp(0.8, 17, k), lerp(9.0, -22, k)), tgt: g.clone().lerp(V(-3, 3, 16), k).setY(lerp(0.2, 3, k)), fov: lerp(46, 56, k) };
      },
      act: (t, f) => {
        f.helmetFall(99, 0, 1);
        f.crowdOn();
      },
    },
  ];
  joinAt(S, '08 track', W.wife, 0.8);
  joinAt(S, '11 push in', W.onCar + 0.05, 0.7);
  joinAt(S, '20 push', W.entered, 0.9, 0, true);
  joinAt(S, '32 macro', W.fired, 0.7);
  joinAt(S, '05 wide', W.ff, 1.0);
  joinAt(S, '24 macro', W.chance, 0.9, 1.5);
  return S;
}

/** Blend two looks (or grades) k of the way from a to b: numbers, number arrays, '#rrggbb' colours and Vector3s blend,
 *  plain objects (the sky) blend field by field, everything else (envKind, the shadow box) switches at halfway. */
function blendObj(a: object, b: object, k: number): object {
  const A = a as Record<string, unknown>;
  const B = b as Record<string, unknown>;
  const o: Record<string, unknown> = { ...(k < 0.5 ? A : B) };
  for (const key of Object.keys(B)) {
    const x = A[key];
    const y = B[key];
    if (typeof x === 'number' && typeof y === 'number') o[key] = lerp(x, y, k);
    else if (Array.isArray(x) && Array.isArray(y) && key !== 'shadow') o[key] = y.map((v: number, i: number) => lerp(x[i] as number, v, k));
    else if (typeof x === 'string' && typeof y === 'string' && /^#[0-9a-f]{6}$/i.test(x) && /^#[0-9a-f]{6}$/i.test(y)) o[key] = '#' + new THREE.Color(x).lerp(new THREE.Color(y), k).getHexString();
    else if (x instanceof THREE.Vector3 && y instanceof THREE.Vector3) o[key] = x.clone().lerp(y, k).normalize();
    else if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x) && !(x instanceof THREE.Vector3)) o[key] = blendObj(x, y, k);
  }
  return o;
}

// ---------------------------------------------------------------- the film
type Who = 'ff' | 'ffBare' | 'sophie' | 'driver' | 'princip' | 'thrower' | 'consp1' | 'consp2' | 'wounded' | 'soldier1' | 'soldier2' | 'soldier3';
type RidePose = Partial<Pose> & { noHat?: boolean };
interface RideOpts { ff?: RidePose; sophie?: RidePose; driver?: RidePose; ffStand?: boolean }
/** the crowd: a few people drawn once each, stood many times along the quay (clones share the drawing) */
const CROWD_SPECS: CastSpec[] = [
  { body: '#3f7ab8', shirt: '#ffffff', hat: 'fez', hatColor: '#c8282e', hair: '#2a1e18', height: 1.5, mustache: true, seed: 101 },
  { body: '#f2b8c8', shirt: '#ffffff', hat: 'ladyhat', hatColor: '#fff6e8', hatStripes: '#3f8ac8', hair: '#6a3a22', dress: '#f2b8c8', blush: true, height: 1.45, seed: 102 },
  { body: '#2f2f3a', shirt: '#ffffff', hat: 'tophat', hatColor: '#1e1e26', hair: '#4a3020', height: 1.55, waistcoat: true, seed: 103 },
  { body: '#5a8a4a', shirt: '#f2e8d0', hat: 'flatcap', hatColor: '#6a4a3a', hair: '#8a5a32', height: 1.45, seed: 104 },
  { body: '#f2d36a', shirt: '#ffffff', hat: 'ladyhat', hatColor: '#f8e8c8', hatStripes: '#d8413a', hair: '#2a1e18', dress: '#f2d36a', blush: true, height: 1.4, seed: 105 },
  { body: '#c84a3a', shirt: '#ffffff', hat: 'fez', hatColor: '#b8202a', hair: '#2a1e18', height: 1.15, blush: true, seed: 106 },
];

export class Film {
  core: Core;
  scene = new THREE.Scene();
  world: World;
  sky = new Sky();
  cast: Record<Who, Actor>;
  hemi = new THREE.HemisphereLight();
  key = new THREE.DirectionalLight('#ffffff', 1);
  fog = new THREE.FogExp2('#000000', 0.01);
  env: Record<EnvKind, THREE.Texture>;
  readonly shots: Shot[];
  private trim: Partial<Grade>;
  private placed = new Set<Who>();
  crowd: Actor[] = [];
  crowdMeshes: THREE.Mesh[] = [];
  private crowdVisible = false;
  private redraw = true;
  private curT = 0;
  private probeCams = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera()];

  static create(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }, mode: Mode) {
    return new Film(canvas, o, mode);
  }

  private constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }, mode: Mode) {
    this.core = new Core(canvas, o);
    this.shots = shots();
    void LOOKS;
    void mode;
    this.trim = TRIM[mode];
    this.env = skyLight(this.core.renderer);
    const s = this.scene;
    s.fog = this.fog;
    s.add(this.hemi, this.key, this.key.target, this.sky.mesh);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048); // swangle (CPU GL): 4096 lost the context
    this.key.shadow.bias = -0.0003;
    this.key.shadow.normalBias = 0.025;
    this.key.shadow.camera.near = 1;
    this.key.shadow.camera.far = 140;
    this.sky.mat.uniforms.uMoonDir.value.copy(MOON_SKY);
    this.world = buildWorld(s);
    // YOURS: the cast. Design your own (engine.md, "The cast"): colours, hat, hair, height, extras and a seed
    // the cast: our own designs of the people of the day, drawn in the genre's rig (big white round heads, ink stick
    // limbs, small costume bodies, hats)
    const ffSpec: CastSpec = { body: '#8fb8de', shirt: '#d8343a', hat: 'plume', hatColor: '#24324a', hair: '#3a2a20', mustache: true, epaulettes: true, belly: 0.5, height: 1.6, seed: 11 };
    this.cast = {
      ff: new Actor(ffSpec),
      ffBare: new Actor({ ...ffSpec, hat: 'hair', hatColor: '#3a2a20' }),
      sophie: new Actor({ body: '#fbf8f2', shirt: '#fbf8f2', hat: 'ladyhat', hatColor: '#fffdf8', hatStripes: '#c44a6a', hair: '#5a3a26', dress: '#fbf8f2', sash: '#d8445a', blush: true, height: 1.5, seed: 12 }),
      driver: new Actor({ body: '#4a4a58', shirt: '#ffffff', hat: 'cap', hatColor: '#2a2a36', hair: '#6a4a30', goggles: true, mustache: true, height: 1.5, seed: 13 }),
      princip: new Actor({ body: '#7a5a44', shirt: '#ffffff', hat: 'hair', hatColor: '#1c1714', hair: '#1c1714', height: 1.42, seed: 14 }),
      thrower: new Actor({ body: '#8a3a40', shirt: '#ffffff', hat: 'flatcap', hatColor: '#3a3a44', hair: '#2a1e18', height: 1.45, seed: 15 }),
      consp1: new Actor({ body: '#3e5a7a', shirt: '#ffffff', hat: 'flatcap', hatColor: '#5a4a3a', hair: '#3a2a20', height: 1.45, seed: 16 }),
      consp2: new Actor({ body: '#5a6a3a', shirt: '#ffffff', hat: 'hair', hatColor: '#4a3020', hair: '#4a3020', height: 1.4, seed: 17 }),
      wounded: new Actor({ body: '#8fb8de', shirt: '#ffffff', hat: 'bandage', hatColor: '#ffffff', hair: '#5a3a26', mustache: true, height: 1.5, seed: 18 }),
      soldier1: new Actor({ body: '#7a8058', shirt: '#d8d0b0', hat: 'helmet', hatColor: '#6a7050', hair: '#3a2a20', height: 1.5, seed: 19 }),
      soldier2: new Actor({ body: '#5a7ab8', shirt: '#d8d0b0', hat: 'helmet', hatColor: '#5a78b0', hair: '#3a2a20', height: 1.5, mustache: true, seed: 20 }),
      soldier3: new Actor({ body: '#7a8058', shirt: '#d8d0b0', hat: 'helmet', hatColor: '#6a7050', hair: '#8a5a32', height: 1.45, seed: 21 }),
    };
    for (const a of Object.values(this.cast)) {
      s.add(a.mesh, a.blob);
      a.hide();
    }
    // the crowd along the river wall and the house fronts
    this.crowd = CROWD_SPECS.map((sp) => new Actor(sp));
    const cr = rng(7);
    const spots: THREE.Vector3[] = [];
    for (let x = 28; x < 60; x += 1.15) if (Math.abs(x - THROWER.x) > 1.3) spots.push(V(x + (cr() - 0.5) * 0.3, 0, QUAY.river + 0.85 + cr() * 0.5));
    for (let x = -22; x < -2; x += 1.3) if (Math.abs(x - BRIDGE_X) > 3.2) spots.push(V(x, 0, QUAY.river + 0.9 + cr() * 0.4));
    for (let x = 14; x < 62; x += 1.5) spots.push(V(x + (cr() - 0.5) * 0.4, 0.16, QUAY.front - 0.9 - cr() * 0.4));
    for (let x = -30; x < -6; x += 1.7) spots.push(V(x, 0.16, QUAY.front - 0.9 - cr() * 0.4));
    spots.forEach((p, i) => {
      const a = this.crowd[Math.floor(cr() * this.crowd.length)];
      const m = new THREE.Mesh(a.mesh.geometry, a.colorMat);
      m.userData.normalMaterial = a.normalMat;
      m.customDepthMaterial = a.mesh.customDepthMaterial;
      m.castShadow = true;
      m.position.copy(p);
      m.userData.flip = i % 2 === 0;
      s.add(m);
      this.crowdMeshes.push(m);
    });
    this.core.collect(s); // last: every mesh built so far gets its normal material for the ink pass
  }

  /** Place a character with its feet at p, facing the camera, in a Pose (engine/cast.ts: face, arms, turn, walk, talk). */
  put(who: Who, p: THREE.Vector3, pose: Pose, flip = false) {
    const a = this.cast[who];
    a.place(p.x, p.y, p.z, this.core.camera, flip);
    if (this.redraw) a.draw(this.alive(who, pose)); // drawn once a frame, not per motion-blur subframe
    this.placed.add(who);
  }

  // ---------------------------------------------------------------- what the shots call
  private resetProps() {
    const w = this.world;
    w.car.group.visible = false;
    w.bomb.visible = false;
    w.blast.update(-10);
    w.warSmoke.update(-10);
    w.blastGlow.visible = false;
    w.muzzle.visible = false;
    w.helmet.visible = false;
    w.tape.visible = false;
    w.mapFlames.mesh.visible = false;
    w.mapSpark.visible = false;
    w.sparkLight.intensity = 0;
    for (const c of w.countries) {
      c.mat.color.set(c.base);
      c.mesh.scale.y = 1;
    }
    this.crowdVisible = false;
  }
  /** the car on its city route at s, the people in it */
  ride(s: number, steer: number, t: number, o: RideOpts = {}) {
    const { p, yaw } = carPath(s);
    this.rideAt(p, yaw, s, steer, t, o);
  }
  rideAt(p: THREE.Vector3, yaw: number, roll: number, steer: number, t: number, o: RideOpts = {}) {
    const car = this.world.car;
    car.group.visible = true;
    car.set(p, yaw, roll, steer);
    car.group.updateMatrixWorld();
    const ffp = o.ff ?? {};
    const who: Who = ffp.noHat ? 'ffBare' : 'ff';
    const lift = o.ffStand ? V(0, 0.18, 0) : V(0, 0, 0);
    this.put(who, car.at(car.seat.ff).add(lift), { face: 'smug', arms: 'down', turn: 0.2, ...ffp } as Pose);
    this.put('sophie', car.at(car.seat.sophie), { face: 'neutral', arms: 'down', turn: 0.2, ...(o.sophie ?? {}) } as Pose);
    this.put('driver', car.at(car.seat.driver), { face: 'neutral', arms: 'wheel', turn: 0.2, ...(o.driver ?? {}) } as Pose);
  }
  bombShow(t: number) {
    const b = bombAtT(t);
    if (!b) return;
    this.world.bomb.visible = true;
    this.world.bomb.position.copy(b);
    this.world.bomb.rotation.set(t * 7, t * 5, 0);
  }
  boom(t: number) {
    const w = this.world;
    const age = t - W.boom;
    if (age < 0) return;
    w.blast.update(age);
    if (age < 0.4) {
      w.blastGlow.visible = true;
      w.blastGlow.position.copy(BOMB_HIT).add(V(0, 1.0, 0));
      w.blastGlow.scale.setScalar(4 + 14 * Math.sin((age / 0.4) * Math.PI * 0.5));
      (w.blastGlow.material as THREE.SpriteMaterial).opacity = 1 - age / 0.4;
    }
  }
  muzzleAt(k: number) {
    if (k <= 0.05) return;
    const w = this.world;
    w.muzzle.visible = true;
    w.muzzle.position.copy(PRINCIP).add(V(-0.5, 1.12, 0));
    w.muzzle.scale.setScalar(0.4 + 0.7 * k);
    (w.muzzle.material as THREE.SpriteMaterial).opacity = k;
  }
  helmetFall(t: number, a: number, b: number) {
    const w = this.world;
    if (t < a) return;
    const k = remap(t, a, b);
    const top = carPt(S_STOP - 0.25, V(-1.18, 2.02, 0.36));
    const end = carPt(S_STOP - 0.25, V(-1.0, 0.02, 1.45));
    const p = top.clone().lerp(end, k);
    p.y = lerp(top.y, end.y, k * k) + Math.sin(Math.PI * k) * 0.35 + (k >= 1 ? Math.abs(Math.sin((t - b) * 14)) * 0.06 * Math.exp(-(t - b) * 5) : 0);
    w.helmet.visible = true;
    w.helmet.position.copy(p);
    w.helmet.rotation.set(k * 4.2, 0.6, k >= 1 ? 1.35 : k * 1.35);
  }
  /** the fire on the map: a spark at Sarajevo at a0, flames spreading from a1 to a2 */
  mapFire(t: number, a0: number, a1: number, a2: number, sparkOnly = false, keep = false) {
    const w = this.world;
    const sj = mapXY(...SARAJEVO_LL);
    if (t >= a0 - 0.35) {
      const k = remap(t, a0 - 0.35, a0);
      w.mapSpark.visible = true;
      w.mapSpark.position.copy(sj).add(V(0, 0.2 + (1 - k) * 0.6, 0));
      const fl = t > a0 ? 1 + 0.6 * Math.exp(-(t - a0) * 4) : 0.6;
      w.mapSpark.scale.setScalar((sparkOnly ? 0.1 : 0.14) * fl * (0.9 + 0.1 * Math.sin(t * 40)));
      w.sparkLight.position.copy(sj).add(V(0, 0.3, 0));
      w.sparkLight.intensity = t > a0 ? 1.2 : 0.5;
    }
    if (sparkOnly) return;
    const g = smoothstep(a1, a2, t);
    if (g > 0.01 || keep) {
      w.mapFlames.mesh.visible = g > 0.01;
      w.mapFlames.mat.uniforms.uGrow.value = g;
      w.mapFlames.mat.uniforms.uI.value = Math.min(1, g * 2);
    }
  }
  /** the alliances: Austria-Hungary and Serbia first, then the two sides one after another, rising off the table */
  mapWar(t: number) {
    const order = ['النمسا والمجر', 'صربيا', 'روسيا', 'ألمانيا', 'فرنسا', 'بريطانيا', 'العثمانية', 'إيطاليا'];
    for (const c of this.world.countries) {
      let k = 0;
      if (c.side === 'n') continue;
      const i = c.name ? order.indexOf(c.name) : 7;
      const t0 = i <= 1 ? W.serbia - 0.1 + i * 0.25 : W.alliances + 0.1 + (i - 2) * 0.28;
      k = smoothstep(t0, t0 + 0.25, t);
      const to = c.side === 'c' ? '#e2483a' : '#3f78d8';
      c.mat.color.set(c.base).lerp(new THREE.Color(to), k);
      c.mesh.scale.y = 1 + 2.5 * k;
    }
  }
  crowdOn() {
    this.crowdVisible = true;
  }
  private faceCrowd(t: number) {
    const cam = this.core.camera.position;
    const near = this.crowdVisible;
    if (near && this.redraw) {
      this.crowd.forEach((a, i) => {
        const ph = Math.floor(((t * 1.2 + i * 0.37) % 1) * 4) / 4;
        a.draw({ face: i % 3 === 0 ? 'laugh' : 'smug', arms: i % 2 ? 'flag' : 'wave', phase: ph, turn: 0.1, blink: false });
      });
    }
    for (const m of this.crowdMeshes) {
      m.visible = near;
      if (!near) continue;
      m.rotation.set(0, Math.atan2(cam.x - m.position.x, cam.z - m.position.z), 0);
      m.scale.x = m.userData.flip ? -1 : 1;
    }
  }

  /** Nobody is ever still: a slow sway, breathing and a blink every 3.2 s, each actor on his own phase. */
  private alive(who: Who, pose: Pose): Pose {
    const T = this.curT;
    const ph = 1.7 * (Object.keys(this.cast).indexOf(who) + 1);
    const closed = pose.face === 'laugh' || pose.face === 'sleepy' || pose.face === 'blow';
    return {
      ...pose,
      tilt: (pose.tilt ?? 0) + 0.05 * Math.sin(T * 1.6 + ph) + 0.02 * Math.sin(T * 3.3 + 2 * ph),
      lean: (pose.lean ?? 0) + 0.02 * Math.sin(T * 1.05 + 3 * ph),
      bob: (pose.bob ?? 0) + 2.5 * Math.sin(T * 2.3 + ph),
      blink: pose.blink || (!closed && (T + ph * 0.61) % 3.2 < 0.09),
    };
  }

  /** The shots on screen at t and their weights (two during a dissolve). */
  private shotsAt(t: number): [Shot, number][] {
    const out: [Shot, number][] = [];
    const S = this.shots;
    for (let i = 0; i < S.length; i++) {
      const s = S[i];
      const inD = s.dissolve ? D / 2 : 0;
      const outD = S[i + 1]?.dissolve ? D / 2 : 0;
      if (t < s.a - inD || t >= s.b + outD) continue;
      let w = 1;
      if (inD > 0 && t < s.a + inD) w = remap(t, s.a - inD, s.a + inD);
      if (outD > 0 && t > s.b - outD) w = Math.min(w, 1 - remap(t, s.b - outD, s.b + outD));
      if (w > 0.001) out.push([s, w]);
    }
    if (!out.length) out.push([S[S.length - 1], 1]);
    return out;
  }

  private setLook(look: Look, cam: Cam) {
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
    this.sky.mesh.position.copy(cam.pos); // the dome follows the camera: it's at infinity
    this.world.lampLight.intensity = 0;
    for (const a of [...Object.values(this.cast), ...this.crowd]) {
      (a.colorMat.uniforms.uTint.value as THREE.Color).setRGB(...look.tint);
      (a.colorMat.uniforms.uRim.value as THREE.Color).setRGB(0, 0, 0); // a warm rim from a fire (mill's blast): off
    }
  }

  /** Point a camera along a Cam (the film's camera, or a probe for the shutter). */
  private aim(q: THREE.PerspectiveCamera, c: Cam) {
    q.fov = c.fov ?? 50;
    q.updateProjectionMatrix();
    q.position.copy(c.pos);
    q.up.set(0, 1, 0);
    q.lookAt(c.tgt);
    if (c.roll) q.rotateZ(c.roll);
    q.updateMatrixWorld();
  }

  /** How far the picture moves over the shutter, in output pixels: the most-moving of 27 probe points 2.5, 5 and 15 m
   *  out along the frame's rays (mill round 64). Drives the adaptive shutter and the number of subframes. */
  private shutterPx(shot: Shot, t0: number, t1: number) {
    const { W: w, H } = this.core;
    const [a, b] = this.probeCams;
    for (const [q, tt] of [[a, t0], [b, t1]] as [THREE.PerspectiveCamera, number][]) {
      q.aspect = w / H;
      this.aim(q, handheld(shot.cam(tt), tt, shot.hand ?? 1));
    }
    let px = 0;
    for (const nx of [-0.8, 0, 0.8])
      for (const ny of [-0.8, 0, 0.8])
        for (const d of [2.5, 5, 15]) {
          const v = V(nx, ny, 0.5).unproject(a).sub(a.position).normalize().multiplyScalar(d).add(a.position);
          const p0 = v.clone().project(a);
          const p1 = v.clone().project(b);
          if (Math.abs(p1.z) <= 1) px = Math.max(px, Math.hypot(((p1.x - p0.x) * w) / 2, ((p1.y - p0.y) * H) / 2));
        }
    return px;
  }

  private renderShot(shot: Shot, t: number, weight: number) {
    // a thumbnail can set its own fixed camera (Film.tsx's `thumbCam` prop); unset for the film
    const tc = (globalThis as { __thumbCam?: { pos: number[]; tgt: number[]; fov: number } | null }).__thumbCam;
    // a joined shot: the part on screen for the action, lens and handheld; inside the move, the two looks blended
    const bl = this.blendAt(shot, t);
    const p: Shot = { ...(shot.part ? shot.part(t) : shot), look: bl.look, aperture: bl.aperture };
    const cam = tc ? { pos: V(tc.pos[0], tc.pos[1], tc.pos[2]), tgt: V(tc.tgt[0], tc.tgt[1], tc.tgt[2]), fov: tc.fov } : handheld(shot.cam(t), t, p.hand ?? 1);
    this.aim(this.core.camera, cam); // before act: put() turns the cast to face this camera
    this.placed.clear();
    this.curT = t;
    this.resetProps();
    p.act?.(t, this);
    for (const k of Object.keys(this.cast) as Who[]) if (!this.placed.has(k)) this.cast[k].hide();
    this.world.tick(t);
    this.faceCrowd(t);
    this.sky.mat.uniforms.uTime.value = t; // the clouds drift
    this.setLook(p.look, cam);
    this.scene.updateMatrixWorld();
    this.core.view(this.scene, weight, {
      clear: new THREE.Color(p.look.clear),
      ink: p.look.ink,
      inkFar: 60,
      bloom: p.look.bloom,
      bloomThreshold: p.look.bloomThreshold,
      focus: p.focus ? p.focus(t) : cam.pos.distanceTo(cam.tgt),
      aperture: p.aperture ?? 0,
    });
  }

  /** The look at t: a plain shot's own; inside a join's move, the two parts' looks blended (numbers, colours,
   *  directions and the sky), so the light never switches in one frame (the detector counts that as a cut). */
  private blendAt(s0: Shot, t: number): { look: Look; aperture: number } {
    const m = s0.mix ? s0.mix(t) : null;
    if (!m) {
      const x = s0.part ? s0.part(t) : s0;
      return { look: x.look, aperture: x.aperture ?? 0 };
    }
    const a = this.blendAt(m.A, t);
    const b = this.blendAt(m.B, t);
    return { look: blendObj(a.look, b.look, m.k) as Look, aperture: lerp(a.aperture, b.aperture, m.k) };
  }

  /** Draw the frame at t seconds. quality 0: one subframe (stills, previews); 1: each shot's motion blur. */
  frame(t: number, fps: number, quality: number) {
    const shots = this.shotsAt(t);
    // a dissolve's two shots go into two accumulators, are graded on their own and mixed on screen (mill round 79)
    const two = shots.length === 2;
    this.core.begin();
    shots.forEach(([shot, w], li) => {
      this.core.setLayer(two ? li : 0);
      let n = quality > 0 ? shot.blur ?? 2 : 1;
      // the adaptive shutter (mill rounds 91 and 109): 0.15 of a frame on slow moves rising to 0.3 on fast ones (25 to
      // 70 px a frame), so drifts stay crisp and whips streak; enough subframes to sit at most 5 px apart (up to 24)
      const fast = shot.shutter === undefined && quality > 0 ? smoothstep(25, 70, this.shutterPx(shot, t - 0.5 / fps, t + 0.5 / fps)) : 0;
      const shutter = Math.min(shot.shutterMax ?? 1, shot.shutter ?? lerp(0.15, 0.3, fast)) / fps;
      if (n > 1) n = Math.max(n, Math.min(24, Math.ceil(this.shutterPx(shot, t - shutter / 2, t + shutter / 2) / 5)));
      for (let s = 0; s < n; s++) {
        this.redraw = s === 0;
        this.renderShot(shot, n > 1 ? t + ((s + 0.5) / n - 0.5) * shutter : t, (two ? 1 : w) / n);
      }
    });
    this.core.setLayer(0);
    const gradeOf = (s0: Shot): Grade => {
      const m = s0.mix ? s0.mix(t) : null;
      if (m) return blendObj(gradeOf(m.A), gradeOf(m.B), m.k) as Grade; // inside a join's move the grade travels too
      const s = s0.part ? s0.part(t) : s0;
      const g: Grade = { ...DEFAULT_GRADE, ...s.look.grade, ...(s.grade ? s.grade(t) : {}) };
      for (const k of ['exposure', 'gamma', 'lift', 'contrast', 'sat'] as const) g[k] = (g[k] ?? 1) * (this.trim[k] ?? 1);
      return g;
    };
    if (two) {
      const [[s0, w0], [s1, w1]] = shots;
      this.core.finish(gradeOf(s0), gradeOf(s1), w1 / Math.max(1e-6, w0 + w1));
    } else this.core.finish(gradeOf(shots[0][0]));
  }

  dispose() {
    this.core.dispose();
  }
}
