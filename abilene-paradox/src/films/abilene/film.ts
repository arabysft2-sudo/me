// The Abilene Paradox: an Arabic Short in the house style (flat cartoon cast in painted 3D sets, a flying camera,
// one-word captions). Araby's own narration, 64.59 s. Built on the Sarajevo film's machinery (joins, motion blur,
// dissolves, the ink pass and the grade); the places, the cast and the shots are this film's own.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Sky } from '../../engine/sky';
import { easeInOutCubic, easeInOutSine, easeOutCubic, easeOutBack, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { BILLBOARD, buildWorld, CAFE, CAFE_EXT, DOMINO, FAN, JOURNAL, LANE_X, MOON_DIR, PARK, PARK_YAW, PITCHER, PLATE, ROAD_X, roadPath, SEATS, SIGN85, SIGN_RY, STUDY, SUN_DIR, TABLE, THERMO, TOWN, TYPEWRITER, WINDMILL, World } from './world';
import { CAFE_LOOK, DUST, EnvKind, EVENING, hot, HOT, Look, LOOKS, Mode, road, road_dusty, skyLight, STUDY_LOOK, TRIM } from './looks';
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
/** the start of the ith word of words.json (the shot list cuts on these) */
const T = (i: number) => {
  const w = WORDS[i];
  if (!w) throw new Error(`abilene: no word #${i} in words.json`);
  return w.s;
};
const W = {
  open: 0,
  n85: T(3), // 85 (the sign)
  summer: T(5), // في عز الصيف
  food: T(8), // لمطعم وحش
  nobody: T(10), // ومحدش فيهم
  jerry: T(15), // جيري أستاذ إدارة
  wife: T(19), // مع مراته وأهلها
  texas: T(22), // في تكساس
  deg: T(24), // 40 درجة
  storm: T(26), // وعاصفة تراب
  all: T(28), // والكل قاعد في البلكونة
  domino: T(32), // بيلعب دومينو
  juice: T(34), // وبيشرب عصير
  fan: T(36), // قدام مروحة
  sudden: T(38), // فجأة
  said: T(41), // قال يلا نروح
  abilene: T(44), // أبيلين
  cafe: T(46), // ناكل في كافيتيريا
  thought: T(48), // جيري فكر
  km: T(50), // 85 كيلو
  car: T(52), // في عربية بيويك موديل
  y58: T(56), // 1958
  noAC: T(57), // من غير تكييف
  but: T(60), // بس مراته قالت فكرة حلوة
  ok: T(65), // فقال ماشي
  mil: T(67), // وأم مراته قالت طبعا
  never: T(75), // ما رحتش أبيلين
  hours: T(78), // أربع ساعات
  there: T(80), // رايح جاي
  heat: T(82), // حر وتراب
  eat: T(84), // وأكل
  ad: T(86), // يصلح إعلان لدوا حموضة
  back: T(89), // رجعوا ساكتين قدام المروحة
  asked: T(93), // وجيري سأل
  then: T(100), // ساعتها بدأت الاعترافات
  milConf: T(103), // أم مراته اعترفت
  pair: T(112), // جيري ومراته قالوا
  last: T(120), // وآخر واحد اعترف
  me: T(127), // أنا ما كنتش عايز
  named: T(133), // وجيري هارفي سماها في مقال
  y74: T(138), // سنة 1974
  paradox: T(140), // مفارقة أبيلين
  four: T(142), // أربعة راحوا
  thing: T(144), // لحاجة ما حدش فيهم
  want: T(148), // عايزها
  because: T(149), // لأن كل واحد فاكر إن التاني عايزها
  end: 64.59, // the voice's own length
};
export const DURATION = W.end;

/** Lip sync on the words, for a face that says the line. */
function mouth(t: number) {
  for (const x of WORDS) {
    if (t < x.s - 0.03 || t >= x.e) continue;
    const k = Math.floor((t - x.s + 0.03) * 15);
    const h = Math.abs(Math.sin(k * 12.9898 + x.s * 78.233) * 43758.5453) % 1;
    return k === 0 ? 2 : h < 0.4 ? 3 : h < 0.65 ? 2 : h < 0.85 ? 4 : 1;
  }
  return 1;
}

// ---------------------------------------------------------------- where people and the car are
type Who = 'jerry' | 'wife' | 'fil' | 'mil';
const HEIGHT: Record<Who, number> = { jerry: 1.5, wife: 1.42, fil: 1.55, mil: 1.38 };
/** a head's centre from the feet (the rig's head sits 0.82 of the height up) */
const head = (who: Who, feet: THREE.Vector3) => feet.clone().add(V(0, 0.82 * HEIGHT[who], 0));
const seatHead = (who: Who) => head(who, SEATS[who]);
/** the car on the highway (one speed: 14 m/s) */
const sOpen = (t: number) => 159 + 14 * t; // passes the 85 km sign at 2.2 s
const sMid = (t: number) => 270 + 14 * (t - 37.2); // passes the billboard at 37.2 s
const sEnd = (t: number) => 159 + 14 * (t - W.four);
function carPt(s: number, local: THREE.Vector3) {
  const { p, yaw } = roadPath(s);
  return local.clone().applyAxisAngle(V(0, 1, 0), yaw).add(p);
}
function parkPt(d: number, local: THREE.Vector3) {
  return local.clone().applyAxisAngle(V(0, 1, 0), PARK_YAW).add(PARK).add(V(0, 0, d));
}
/** a close-up: the camera d from the head at bearing a (radians, 0 = from +z), y above it; aimed a little under the
 *  head so the face sits in the upper half, clear of the captions */
function cu(h: THREE.Vector3, d: number, a: number, y = 0.05, fov = 40, down = 0.16): Cam {
  return { pos: h.clone().add(V(Math.sin(a) * d, y, Math.cos(a) * d)), tgt: h.clone().add(V(0, -down, 0)), fov };
}
/** a camera move between two close-ups */
function cuMove(h: THREE.Vector3, t: number, a0: number, b0: number, d0: number, d1: number, ang0: number, ang1: number, y = 0.05, fov = 40) {
  const k = easeOutCubic(remap(t, a0, b0));
  return cu(h, lerp(d0, d1, k), lerp(ang0, ang1, k), y, fov);
}
const PORCH = hot(0, 2, 8);

/** The shot list. */
function shots(): Shot[] {
  const S: Shot[] = [
    {
      // HOOK: no title. The Buick barrels up the empty highway at us, four glum faces behind the windscreen
      id: '01 hook: the Buick on the road',
      a: W.open, b: W.n85, look: road(25),
      hand: 0.7,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.open, W.n85 + 0.3));
        const c = carPt(sOpen(t), V(0, 1.2, 0));
        return { pos: V(lerp(ROAD_X - 4.2, ROAD_X - 3.6, k), lerp(0.9, 1.5, k), 39), tgt: c.clone().add(V(0, lerp(0.4, 0.2, k), 0)), fov: lerp(46, 38, k) };
      },
      act: (t, f) => {
        f.drive(sOpen(t), t, { jerry: { face: 'worried' }, wife: { face: 'neutral' }, fil: { face: 'sleepy' }, mil: { face: 'worried' } });
        f.dust(sOpen(t), t);
        f.sunShow();
      },
    },
    {
      // macro on the green sign: ABILENE 85 km, the camera pushing in
      id: '02 macro: the 85 km sign',
      a: W.n85, b: W.summer, look: road(40, 8),
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.n85, W.summer));
        const n = V(Math.sin(SIGN_RY), 0, Math.cos(SIGN_RY));
        const c = SIGN85.clone().add(V(0, 3.4, 0));
        return { pos: c.clone().addScaledVector(n, lerp(12.0, 9.0, k)).add(V(lerp(0.8, 0.4, k), lerp(-0.6, -0.3, k), 0)), tgt: c, fov: 46 };
      },
      act: (t, f) => {
        f.drive(sOpen(t), t);
        f.dust(sOpen(t), t);
      },
    },
    {
      // in the heat of summer: from behind the car the camera cranes up to a white-hot sun
      id: '03 crane up: the summer sun',
      a: W.summer, b: W.food, look: road(55, 14),
      hand: 0.4,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.summer, W.food + 0.2));
        const c = carPt(sOpen(t), V(0, 1, 0));
        const pos = c.clone().add(V(lerp(-2.5, -3, k), lerp(2.2, 7, k), lerp(-9, -11, k)));
        return { pos, tgt: c.clone().lerp(pos.clone().addScaledVector(SUN_DIR, 60), k * 0.85), fov: lerp(48, 56, k) };
      },
      act: (t, f) => {
        f.drive(sOpen(t), t);
        f.dust(sOpen(t), t);
        f.sunShow(1.2);
      },
      grade: (t) => ({ exposure: 1 + 0.12 * remap(t, W.summer, W.food) }),
    },
    {
      // to an awful restaurant: macro on the plate, a grey lump, a fly
      id: '04 macro: the awful food',
      a: W.food, b: W.nobody, look: CAFE_LOOK,
      aperture: 2.5,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.food, W.nobody));
        return { pos: PLATE.clone().add(V(lerp(0.2, 0.12, k), lerp(0.62, 0.46, k), lerp(0.9, 0.66, k))), tgt: PLATE.clone().add(V(0, 0.03, 0)), fov: 42 };
      },
      act: (t, f) => f.flyAt(t),
    },
    {
      // and none of them wanted to go: through the windscreen, the four faces, the camera sliding across them
      id: '05 windscreen: nobody wanted to go',
      a: W.nobody, b: W.jerry, look: road(95, 8),
      aperture: 1.5, shutterMax: 0.3,
      cam: (t) => {
        const s = sOpen(t);
        const k = easeInOutSine(remap(t, W.nobody, W.jerry));
        return { pos: carPt(s, V(2.3, 1.62, lerp(0.55, -0.55, k))), tgt: carPt(s, V(-0.5, 1.4, lerp(0.25, -0.25, k))), fov: 44 };
      },
      act: (t, f) => {
        f.drive(sOpen(t), t, { jerry: { face: 'worried', turn: 0.2 }, wife: { face: 'worried', turn: -0.2 }, fil: { face: 'smirk', turn: 0.1 }, mil: { face: 'worried', turn: -0.1 } });
      },
    },
    {
      // Jerry, a professor of management: at his chalkboard, pointing, the camera pushing in
      id: '06 the professor',
      a: W.jerry, b: W.wife, look: STUDY_LOOK,
      aperture: 1.5,
      cam: (t) => {
        const h = head('jerry', STUDY.clone().add(V(0.6, 0, -1.7)));
        const k = easeOutCubic(remap(t, W.jerry, W.wife));
        return { pos: h.clone().add(V(lerp(-0.45, -0.2, k), lerp(0.3, 0.2, k), lerp(4.0, 2.7, k))), tgt: h.clone().add(V(-0.45, -0.2, 0)), fov: 42 };
      },
      act: (t, f) => f.put('jerry', STUDY.clone().add(V(0.6, 0, -1.7)), { face: 'smug', arms: 'point', turn: -0.5, look: -0.6, talk: undefined }),
    },
    {
      // with his wife and her parents: along the porch, past the wife to her father and mother
      id: '07 porch: wife and her parents',
      a: W.wife, b: W.texas, look: PORCH,
      aperture: 1.2,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.wife, W.texas));
        const h = seatHead('wife').lerp(seatHead('mil'), k);
        return { pos: h.clone().add(V(lerp(1.6, 0.8, k), 0.25, 3.0)), tgt: h.clone().add(V(0, -0.2, 0)), fov: 46 };
      },
      act: (t, f) => f.sit(t, { wife: { face: 'smug', turn: 0.3 }, fil: { face: 'neutral', turn: 0.2 }, mil: { face: 'smug', turn: 0.2 } }),
    },
    {
      // in Texas: the house, the windmill, the flag, flat land to the mesas; a crane down from high
      id: '08 wide: Texas',
      a: W.texas, b: W.deg, look: hot(2, 0, 26),
      hand: 0.4,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.texas, W.deg + 0.2));
        return { pos: V(lerp(16, 13, k), lerp(16, 6, k), lerp(30, 26, k)), tgt: V(lerp(2, 1, k), lerp(1, 2.4, k), 0), fov: 52 };
      },
      act: (t, f) => f.sit(t, {}),
    },
    {
      // 40 degrees: macro on the porch thermometer, the red line climbing to 40
      id: '09 macro: 40 degrees',
      a: W.deg, b: W.storm, look: hot(-5.8, 4, 4),
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.deg, W.storm));
        return { pos: THERMO.clone().add(V(lerp(0.3, 0.12, k), lerp(-0.05, 0.08, k), lerp(1.7, 1.05, k))), tgt: THERMO.clone().add(V(0.04, 0.08, 0)), fov: 42 };
      },
      act: (t, f) => f.temp(lerp(31, 40, easeOutCubic(remap(t, W.deg, W.deg + 0.6)))),
    },
    {
      // and a dust storm: from the porch steps across the plain, the brown wall rolling in; a crane down
      id: '10 wide: the dust storm',
      a: W.storm, b: W.all, look: DUST,
      hand: 1.0,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.storm, W.all));
        return { pos: V(lerp(7, 6, k), lerp(4.0, 1.7, k), lerp(14, 12, k)), tgt: V(-22, lerp(4.5, 3.5, k), lerp(-6, -4, k)), fov: 56 };
      },
      act: (t, f) => {
        f.stormOn = true;
        f.sit(t, {});
      },
    },
    {
      // and everyone is sitting on the porch: the four at the table, the fan, the haze; a dolly in
      id: '11 porch: all four',
      a: W.all, b: W.domino, look: { ...PORCH, fog: '#e8c898', fogDensity: 0.008 },
      hand: 0.5,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.all, W.domino));
        return { pos: V(lerp(1.4, 1.0, k), lerp(2.4, 2.2, k), lerp(8.2, 7.0, k)), tgt: V(0, 1.35, 1.3), fov: 56 };
      },
      act: (t, f) => f.sit(t, { jerry: { face: 'sleepy', arms: 'fan', phase: t * 0.5 }, wife: { face: 'neutral' }, fil: { face: 'smug' }, mil: { face: 'sleepy' } }),
    },
    {
      // playing dominoes: macro, a tile clacks down on the line
      id: '12 macro: dominoes',
      a: W.domino, b: W.juice, look: hot(0, 2, 3),
      aperture: 3,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.domino, W.juice));
        return { pos: DOMINO.clone().add(V(lerp(0.5, 0.36, k), lerp(0.42, 0.3, k), lerp(0.55, 0.4, k))), tgt: DOMINO.clone().add(V(-0.08, 0.02, 0)), fov: 40 };
      },
      act: (t, f) => {
        f.tileDrop(t, W.domino + 0.12, W.domino + 0.4);
        f.sit(t, {});
      },
    },
    {
      // and drinking lemonade: macro on the sweating pitcher, the ice bobbing; a slow orbit
      id: '13 macro: lemonade',
      a: W.juice, b: W.fan, look: hot(0, 2, 3),
      aperture: 2.5,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.juice, W.fan));
        const a = lerp(-0.4, 0.3, k);
        const c = PITCHER.clone().add(V(0, 0.2, 0));
        return { pos: c.clone().add(V(Math.sin(a) * 1.05, lerp(0.16, 0.1, k), Math.cos(a) * 1.05)), tgt: c, fov: 40 };
      },
      act: (t, f) => {
        f.iceBob(t);
        f.sit(t, {});
      },
    },
    {
      // in front of a fan: macro, the blades a blur, the camera pushing into the cage
      id: '14 macro: the fan',
      a: W.fan, b: W.sudden, look: hot(2.7, 2.5, 3),
      aperture: 2,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.fan, W.sudden));
        const hd = FAN.clone().add(V(-0.05, 1.35, 0.02));
        const fw = V(-Math.cos(0.5), 0, Math.sin(0.5)); // the way the fan faces
        return { pos: hd.clone().addScaledVector(fw, lerp(1.2, 0.62, k)).add(V(0, lerp(0.1, 0.03, k), lerp(0.25, 0.08, k))), tgt: hd, fov: 44 };
      },
      act: (t, f) => f.sit(t, { jerry: { face: 'sleepy', arms: 'fan', phase: t * 0.5 } }),
    },
    {
      // suddenly, his father-in-law: a snap push in, his eyes go wide
      id: '15 push: the father-in-law',
      a: W.sudden, b: W.said, look: PORCH,
      aperture: 1.5,
      cam: (t) => cuMove(seatHead('fil'), t, W.sudden, W.sudden + 0.45, 4.2, 2.4, 0.35, 0.2),
      act: (t, f) => f.sit(t, { fil: { face: t < W.sudden + 0.35 ? 'sleepy' : 'shock', emanata: t > W.sudden + 0.35 ? 1 : 0, turn: 0.2 }, jerry: { face: 'sleepy' } }),
    },
    {
      // he said: let's go to Abilene! A finger up, a grin
      id: '16 close: let\'s go',
      a: W.said, b: W.abilene, look: PORCH,
      aperture: 1.5,
      cam: (t) => cuMove(seatHead('fil'), t, W.said, W.abilene, 2.4, 2.1, 0.2, 0.05),
      act: (t, f) => f.sit(t, { fil: { face: 'laugh', arms: 'raise', armsFrom: 'down', armsK: smoothstep(W.said, W.said + 0.3, t), talk: mouth(t), turn: 0.15 } }),
    },
    {
      // Abilene: the city-limits sign, a push in
      id: '17 push: the Abilene sign',
      a: W.abilene, b: W.cafe, look: road(230, 8),
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.abilene, W.cafe));
        const n = V(Math.sin(SIGN_RY), 0, Math.cos(SIGN_RY));
        const c = TOWN.clone().add(V(0, 2.9, 0));
        return { pos: c.clone().addScaledVector(n, lerp(9.0, 6.4, k)).add(V(0, lerp(-0.8, -0.4, k), 0)), tgt: c, fov: 46 };
      },
      act: (t, f) => f.sunShow(),
    },
    {
      // to eat at a cafeteria: the diner front, a crane up to the big sign
      id: '18 crane up: the cafeteria',
      a: W.cafe, b: W.thought, look: { ...HOT, shadow: [CAFE_EXT.x, CAFE_EXT.z, 14] },
      hand: 0.5,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.cafe, W.thought));
        return { pos: CAFE_EXT.clone().add(V(lerp(-4, -3, k), lerp(1.6, 4.5, k), lerp(30, 26, k))), tgt: CAFE_EXT.clone().add(V(0, lerp(3.5, 6.2, k), -1.5)), fov: 56 };
      },
    },
    {
      // Jerry thought: a close-up, worried, his eyes sliding to the side
      id: '19 close: Jerry thinks',
      a: W.thought, b: W.km, look: PORCH,
      aperture: 1.5,
      cam: (t) => cuMove(seatHead('jerry'), t, W.thought, W.km, 2.6, 2.1, -0.35, -0.25),
      act: (t, f) => f.sit(t, { jerry: { face: 'worried', look: lerp(0, -0.8, smoothstep(W.thought, W.thought + 0.4, t)), turn: -0.3, emanata: 0.6 } }),
    },
    {
      // 85 km: high over the empty highway, straight to the horizon
      id: '20 high: 85 km of road',
      a: W.km, b: W.car, look: road(60, 30),
      hand: 0.3,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.km, W.car));
        return { pos: V(ROAD_X - 6, lerp(12, 24, k), lerp(-10, -20, k)), tgt: V(ROAD_X, 0, 160), fov: 50 };
      },
      act: (t, f) => f.sunShow(),
    },
    {
      // in a Buick: in the yard, low past the fins
      id: '21 low: the Buick',
      a: W.car, b: W.y58, look: hot(PARK.x, PARK.z, 8),
      hand: 0.5,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.car, W.y58));
        return { pos: parkPt(0, V(lerp(-4.6, -3.8, k), 0.7, lerp(3.4, 2.2, k))), tgt: parkPt(0, V(0, 0.9, 0)), fov: 46 };
      },
      act: (t, f) => f.park(0, t, null),
    },
    {
      // model 1958: macro on the plate
      id: '22 macro: 1958',
      a: W.y58, b: W.noAC, look: hot(PARK.x, PARK.z, 6),
      aperture: 2.5,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.y58, W.noAC));
        const pl = parkPt(0, V(-2.79, 0.72, 0));
        return { pos: pl.clone().add(V(lerp(0.25, 0.08, k), lerp(0.12, 0.04, k), lerp(-1.3, -0.75, k))), tgt: pl, fov: 40 };
      },
      act: (t, f) => f.park(0, t, null),
    },
    {
      // with no air conditioning: from the back seat, the dash, the AIR knob crossed out, heat shimmer
      id: '23 macro: no air',
      a: W.noAC, b: W.but, look: hot(PARK.x, PARK.z, 6),
      aperture: 2,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.noAC, W.but));
        return { pos: parkPt(0, V(lerp(-0.2, 0.25, k), 1.38, lerp(0.95, 0.75, k))), tgt: parkPt(0, V(0.81, 1.2, 0.68)), fov: 42 };
      },
      act: (t, f) => f.park(0, t, null),
      grade: () => ({ warm: 0.05, sat: 1.1 }),
    },
    {
      // but his wife said: what a great idea! She beams
      id: '24 close: the wife says yes',
      a: W.but, b: W.ok, look: PORCH,
      aperture: 1.5,
      cam: (t) => cuMove(seatHead('wife'), t, W.but, W.ok, 2.5, 2.1, 0.3, 0.15),
      act: (t, f) => f.sit(t, { wife: { face: 'laugh', arms: 'up', armsFrom: 'down', armsK: smoothstep(W.but + 0.4, W.but + 0.8, t), talk: mouth(t), turn: 0.2, emanata: 0.4 } }),
    },
    {
      // so he said: okay. A shrug and a smile he doesn't mean
      id: '25 close: Jerry says okay',
      a: W.ok, b: W.mil, look: PORCH,
      aperture: 1.5,
      cam: (t) => cuMove(seatHead('jerry'), t, W.ok, W.mil, 2.3, 2.1, -0.25, -0.15),
      act: (t, f) => f.sit(t, { jerry: { face: 'smirk', arms: 'shrug', armsFrom: 'down', armsK: smoothstep(W.ok, W.ok + 0.3, t), talk: mouth(t), turn: -0.2 } }),
    },
    {
      // and her mother: of course! I've wanted to go for ages
      id: '26 close: the mother-in-law',
      a: W.mil, b: W.never, look: PORCH,
      aperture: 1.5,
      cam: (t) => cuMove(seatHead('mil'), t, W.mil, W.never, 2.6, 2.1, 0.45, 0.3),
      act: (t, f) => f.sit(t, { mil: { face: 'laugh', arms: 'wave', phase: t * 1.2, talk: mouth(t), turn: 0.3 } }),
    },
    {
      // I've never been to Abilene: the Buick, all four aboard, rolls out of the yard at us, dust behind
      id: '27 low: off they go',
      a: W.never, b: W.hours, look: hot(PARK.x, PARK.z + 6, 12),
      hand: 0.7,
      cam: (t) => {
        const d = lerp(0, 7, easeInOutSine(remap(t, W.never, W.hours)));
        const c = parkPt(d, V(0, 1.1, 0));
        const k = easeOutCubic(remap(t, W.never, W.hours));
        return { pos: V(PARK.x - lerp(4.5, 3.5, k), lerp(0.6, 1.1, k), PARK.z + 14), tgt: c, fov: 46 };
      },
      act: (t, f) => {
        const d = lerp(0, 7, easeInOutSine(remap(t, W.never, W.hours)));
        f.park(d, t, { jerry: { face: 'smirk' }, wife: { face: 'smug' }, fil: { face: 'smug' }, mil: { face: 'laugh' } });
      },
    },
    {
      // four hours: macro on the dash clock, the hands spinning
      id: '28 macro: four hours',
      a: W.hours, b: W.there, look: road(0, 6),
      aperture: 2,
      shutterMax: 0.35,
      cam: (t) => {
        const s = sMid(t);
        const c = carPt(s, V(0.81, 1.22, 0.33));
        return { pos: carPt(s, V(0.3, 1.27, lerp(0.42, 0.36, remap(t, W.hours, W.there)))), tgt: c, fov: 62 };
      },
      act: (t, f) => {
        f.drive(sMid(t), t);
        f.clock(3 + 4 * easeInOutSine(remap(t, W.hours, W.there)));
      },
    },
    {
      // there and back: high above, the Buick tearing along the endless road
      id: '29 high: there and back',
      a: W.there, b: W.heat, look: road(40, 20),
      hand: 0.5,
      cam: (t) => {
        const c = carPt(sMid(t), V(0, 0, 0));
        const k = easeInOutSine(remap(t, W.there, W.heat));
        return { pos: c.clone().add(V(lerp(-10, -7, k), lerp(16, 12, k), lerp(-14, -6, k))), tgt: c.clone().add(V(0, 0, lerp(10, 14, k))), fov: 50 };
      },
      act: (t, f) => {
        f.drive(sMid(t), t);
        f.dust(sMid(t), t);
        f.sunShow();
      },
    },
    {
      // heat and dust: through the windscreen, four sweating faces, fanning, the haze in the cabin
      id: '30 windscreen: heat and dust',
      a: W.heat, b: W.eat, look: road_dusty(70, 8),
      aperture: 1.5, shutterMax: 0.3, hand: 1.4,
      cam: (t) => {
        const s = sMid(t);
        return { pos: carPt(s, V(2.15, 1.6, -0.2)), tgt: carPt(s, V(-0.5, 1.38, 0.05)), fov: 44 };
      },
      act: (t, f) => {
        const s = sMid(t);
        f.drive(s, t, { jerry: { face: 'worried', emanata: 1, flush: 0.35, flushColor: '#ff7a5a' }, wife: { face: 'worried', arms: 'fan', phase: t * 0.6, emanata: 1 }, fil: { face: 'worried', emanata: 1 }, mil: { face: 'shock', arms: 'cough', emanata: 1 } });
        f.dust(s, t);
      },
    },
    {
      // and food: the plate again, closer, the fly landing
      id: '31 macro: the food again',
      a: W.eat, b: W.ad, look: CAFE_LOOK,
      aperture: 3,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.eat, W.ad));
        return { pos: PLATE.clone().add(V(lerp(-0.42, -0.3, k), lerp(0.42, 0.32, k), lerp(0.62, 0.48, k))), tgt: PLATE.clone().add(V(0, 0.03, 0)), fov: 40 };
      },
      act: (t, f) => f.flyAt(t, true),
    },
    {
      // fit for an antacid advert: the billboard, the Buick passing under it, a push in on the bottle
      id: '32 push: the antacid billboard',
      a: W.ad, b: W.back, look: road(120, 16),
      hand: 0.6,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.ad, W.back));
        const n = V(Math.sin(-2.61), 0, Math.cos(-2.61));
        const c = BILLBOARD.clone().add(V(0, 6.4, 0));
        return { pos: c.clone().addScaledVector(n, lerp(22, 11, k)).add(V(0, lerp(-4.6, -1.6, k), 0)), tgt: c.clone().add(V(0, lerp(-1.5, 0, k), 0)), fov: 48 };
      },
      act: (t, f) => {
        f.drive(sMid(t), t);
        f.dust(sMid(t), t);
      },
    },
    {
      // they came back and sat in silence in front of the fan: evening, a slow push (a dissolve: time has passed)
      id: '33 evening: back in silence',
      a: W.back, b: W.asked, look: { ...EVENING, shadow: [0, 2, 8] }, dissolve: true,
      hand: 0.3,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.back, W.asked));
        return { pos: V(lerp(1.5, 1.0, k), lerp(2.2, 2.0, k), lerp(6.8, 5.6, k)), tgt: V(-0.3, 1.4, 1.3), fov: 46 };
      },
      act: (t, f) => f.sit(t, { jerry: { face: 'sleepy', soot: 0.15 }, wife: { face: 'neutral', soot: 0.15 }, fil: { face: 'sleepy', soot: 0.2 }, mil: { face: 'neutral', soot: 0.15 } }),
    },
    {
      // and Jerry asked: a great trip, wasn't it? A brave smile
      id: '34 close: Jerry asks',
      a: W.asked, b: W.then, look: { ...EVENING, shadow: [1.5, 1.2, 4] },
      aperture: 1.5,
      cam: (t) => cuMove(seatHead('jerry'), t, W.asked, W.then, 2.5, 2.1, -0.3, -0.15),
      act: (t, f) => f.sit(t, { jerry: { face: 'smirk', arms: 'shrug', armsFrom: 'down', armsK: smoothstep(W.asked + 0.8, W.asked + 1.2, t), talk: mouth(t), turn: -0.3 }, wife: { face: 'neutral' } }),
    },
    {
      // then the confessions began: over the table, three faces flush red, one after another
      id: '35 push: the confessions begin',
      a: W.then, b: W.milConf, look: { ...EVENING, shadow: [0, 2, 6] },
      hand: 0.8,
      cam: (t) => {
        const k = easeInOutCubic(remap(t, W.then, W.milConf));
        return { pos: V(lerp(0.4, 0.2, k), lerp(2.6, 1.95, k), lerp(5.8, 4.2, k)), tgt: V(0, 1.45, 1.25), fov: 50 };
      },
      act: (t, f) => {
        const r = (who: number) => smoothstep(W.then + 0.4 + who * 0.3, W.then + 0.8 + who * 0.3, t);
        f.sit(t, {
          mil: { face: r(0) > 0.5 ? 'angry' : 'neutral', flush: r(0), flushColor: '#e8343a', emanata: r(0) },
          wife: { face: r(1) > 0.5 ? 'angry' : 'neutral', flush: r(1), flushColor: '#e8343a' },
          jerry: { face: r(2) > 0.5 ? 'angry' : 'neutral', flush: r(2) * 0.8, flushColor: '#e8343a' },
          fil: { face: 'worried' },
        });
      },
    },
    {
      // her mother confessed she wanted to stay home: angry, pointing at the house behind her
      id: '36 close: the mother-in-law confesses',
      a: W.milConf, b: T(107), look: { ...EVENING, shadow: [-1.5, 1.2, 4] },
      aperture: 1.5,
      cam: (t) => cuMove(seatHead('mil'), t, W.milConf, T(107), 2.6, 2.2, 0.4, 0.3),
      act: (t, f) => f.sit(t, { mil: { face: 'angry', arms: 'point', turn: -0.6, talk: mouth(t), flush: 0.6, flushColor: '#e8343a', emanata: 1 } }),
    },
    {
      // she wanted to stay home: the reverse angle, a push in on the red face
      id: '36b push: stay home',
      a: T(107), b: W.pair, look: { ...EVENING, shadow: [-1.5, 1.2, 4] },
      aperture: 1.5,
      cam: (t) => cuMove(seatHead('mil'), t, T(107), W.pair, 1.8, 1.4, -0.25, -0.15, 0.08),
      act: (t, f) => f.sit(t, { mil: { face: 'angry', arms: 'point', turn: -0.6, talk: mouth(t), flush: 0.6, flushColor: '#e8343a', emanata: 1 } }),
    },
    {
      // Jerry and his wife said they only went for the others: a two-shot, both pointing across the table
      id: '37 two-shot: for the rest of you',
      a: W.pair, b: W.last, look: { ...EVENING, shadow: [1, 1.2, 4] },
      aperture: 1.0,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.pair, W.last));
        const c = seatHead('wife').lerp(seatHead('jerry'), 0.5);
        return { pos: c.clone().add(V(lerp(0.3, 0.1, k), 0.15, lerp(3.6, 3.1, k))), tgt: c.clone().add(V(0, -0.2, 0)), fov: 44 };
      },
      act: (t, f) => f.sit(t, { jerry: { face: 'angry', arms: 'point', turn: -0.7, talk: mouth(t), flush: 0.5, flushColor: '#e8343a' }, wife: { face: 'angry', arms: 'point', turn: -0.7, talk: mouth(t + 0.13), flush: 0.5, flushColor: '#e8343a' } }),
    },
    {
      // and the last to confess was the one who suggested it: a push in, he shrinks
      id: '38 push: the last one',
      a: W.last, b: T(124), look: { ...EVENING, shadow: [-0.5, 1.2, 4] },
      aperture: 1.0,
      cam: (t) => cuMove(seatHead('fil'), t, W.last, T(124), 4.6, 3.8, 0.45, 0.4, 0.3, 44),
      act: (t, f) => f.sit(t, { fil: { face: 'worried', turn: 0.1, emanata: smoothstep(W.last + 1, W.last + 1.5, t), flush: 0.4 * smoothstep(W.last + 0.5, W.last + 2, t), flushColor: '#c8a0e0' }, mil: { face: 'angry', arms: 'point', turn: 0.6 }, wife: { face: 'angry', arms: 'point', turn: -0.6 } }),
    },
    {
      // the one who suggested it: a push in, the sweat drop
      id: '38b push: who suggested it',
      a: T(124), b: W.me, look: { ...EVENING, shadow: [-0.5, 1.2, 4] },
      aperture: 1.5,
      cam: (t) => cuMove(seatHead('fil'), t, T(124), W.me, 2.4, 1.8, 0.55, 0.5, 0.15),
      act: (t, f) => f.sit(t, { fil: { face: 'worried', turn: 0.1, emanata: smoothstep(W.last + 1, W.last + 1.5, t), flush: 0.4 * smoothstep(W.last + 0.5, W.last + 2, t), flushColor: '#c8a0e0' }, mil: { face: 'angry', arms: 'point', turn: 0.6 }, wife: { face: 'angry', arms: 'point', turn: -0.6 } }),
    },
    {
      // I didn't want to go! I thought you were bored: his close-up, a helpless shrug
      id: '39 close: I thought you were bored',
      a: W.me, b: T(131), look: { ...EVENING, shadow: [-0.5, 1.2, 4] },
      aperture: 1.5,
      cam: (t) => cuMove(seatHead('fil'), t, W.me, T(131), 2.9, 2.6, 0.45, 0.4, 0.15),
      act: (t, f) => f.sit(t, { fil: { face: 'worried', arms: 'shrug', armsFrom: 'down', armsK: smoothstep(W.me, W.me + 0.4, t), talk: mouth(t), turn: 0.0, emanata: 1 } }),
    },
    {
      // I thought you were bored: closer, from the other side of the pitcher
      id: '39b close: bored',
      a: T(131), b: W.named, look: { ...EVENING, shadow: [-0.5, 1.2, 4] },
      aperture: 1.5,
      cam: (t) => cuMove(seatHead('fil'), t, T(131), W.named, 1.7, 1.4, 0.15, 0.25, 0.1),
      act: (t, f) => f.sit(t, { fil: { face: 'worried', arms: 'shrug', armsFrom: 'down', armsK: smoothstep(W.me, W.me + 0.4, t), talk: mouth(t), turn: 0.0, emanata: 1 } }),
    },
    {
      // and Jerry Harvey named it in an article: the study, at the typewriter (a dissolve: years later)
      id: '40 study: the article',
      a: W.named, b: W.y74, look: STUDY_LOOK, dissolve: true,
      aperture: 1.5,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.named, W.y74));
        const h = head('jerry', STUDY.clone().add(V(-0.5, 0.05, -0.25)));
        return { pos: h.clone().add(V(lerp(1.6, 1.1, k), lerp(0.1, 0.0, k), lerp(2.6, 2.0, k))), tgt: h.clone().add(V(0, -0.35, 0.3)), fov: 44 };
      },
      act: (t, f) => f.put('jerry', STUDY.clone().add(V(-0.5, 0.05, -0.25)), { face: 'determined', arms: 'wheel', turn: 0.2, look: 0.2, bob: 3 * Math.sin(t * 20) }),
    },
    {
      // in 1974: macro on the journal, Summer 1974
      id: '41 macro: 1974',
      a: W.y74, b: W.paradox, look: STUDY_LOOK,
      aperture: 2.5,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.y74, W.paradox));
        const c = JOURNAL.clone().add(V(0.01, 0.01, -0.06));
        return { pos: c.clone().add(V(lerp(0.02, 0.0, k), lerp(0.62, 0.46, k), lerp(0.42, 0.3, k))), tgt: c, fov: 40 };
      },
    },
    {
      // the Abilene Paradox: the camera rises to read the whole cover
      id: '42 crane up: the title',
      a: W.paradox, b: W.four, look: STUDY_LOOK,
      aperture: 2,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.paradox, W.four));
        const c = JOURNAL.clone().add(V(0, 0.01, 0.02));
        return { pos: c.clone().add(V(0, lerp(0.42, 0.62, k), lerp(0.24, 0.12, k))), tgt: c, fov: 42 };
      },
    },
    {
      // four people went: the hook again, the Buick barrelling at us
      id: '43 callback: four went',
      a: W.four, b: W.thing, look: road(25),
      hand: 0.7,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.four, W.thing));
        const c = carPt(sEnd(t), V(0, 1.2, 0));
        return { pos: V(ROAD_X - 3.6, lerp(1.9, 1.6, k), 32), tgt: c.clone().add(V(0, 0.2, 0)), fov: 40 };
      },
      act: (t, f) => {
        f.drive(sEnd(t), t, { jerry: { face: 'worried' }, wife: { face: 'worried' }, fil: { face: 'worried' }, mil: { face: 'worried' } });
        f.dust(sEnd(t), t);
        f.sunShow();
      },
    },
    {
      // for something none of them wanted: the four glum faces through the glass
      id: '44 windscreen: nobody wanted it',
      a: W.thing, b: W.want, look: road(25, 8),
      aperture: 1.5, shutterMax: 0.3,
      cam: (t) => {
        const s = sEnd(t);
        const k = easeInOutSine(remap(t, W.thing, W.want));
        return { pos: carPt(s, V(2.2, 1.62, lerp(-0.5, 0.5, k))), tgt: carPt(s, V(-0.5, 1.4, 0)), fov: 46 };
      },
      act: (t, f) => f.drive(sEnd(t), t, { jerry: { face: 'angry' }, wife: { face: 'angry' }, fil: { face: 'worried' }, mil: { face: 'angry' } }),
    },
    {
      // wanted: the plate, the fly
      id: '45 macro: wanted',
      a: W.want, b: W.because, look: CAFE_LOOK,
      aperture: 3,
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.want, W.because));
        return { pos: PLATE.clone().add(V(0.05, lerp(0.72, 0.56, k), lerp(0.5, 0.4, k))), tgt: PLATE.clone(), fov: 40 };
      },
      act: (t, f) => f.flyAt(t),
    },
    {
      // because each one thought the other wanted it: the four at the table, each looking at the next; the camera
      // rises over the porch roof to the Buick and the long road out (crane up), held to the last word: the loop
      id: '46 end: each thought the other wanted it',
      a: W.because, b: W.end, look: { ...EVENING, shadow: [2, 4, 14] },
      hand: 0.3,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.because, W.end - 0.4));
        return { pos: V(lerp(0.9, -0.5, k), lerp(2.0, 4.2, k), lerp(5.8, 13.5, k)), tgt: V(lerp(0, 1.2, k), lerp(1.45, 1.5, k), lerp(1.3, 2.5, k)), fov: lerp(46, 52, k) };
      },
      act: (t, f) => {
        f.sit(t, { mil: { face: 'worried', turn: 0.7, look: 0.8 }, fil: { face: 'worried', turn: 0.7, look: 0.8 }, wife: { face: 'worried', turn: -0.7, look: -0.8 }, jerry: { face: 'worried', turn: -0.7, look: -0.8 } });
        f.park(0, t, null);
      },
    },
  ];
  joinAt(S, '12 macro', W.juice, 0.7);
  joinAt(S, '15 push', W.said, 0.7);
  joinAt(S, '21 low', W.y58, 0.8);
  joinAt(S, '41 macro', W.paradox, 0.8);
  return S;
}

/** Blend two looks (or grades) k of the way from a to b. */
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
type Faces = Partial<Record<Who, Partial<Pose>>>;

export class Film {
  core: Core;
  scene = new THREE.Scene();
  world: World;
  stormOn = false;
  sky = new Sky();
  cast: Record<Who, Actor>;
  hemi = new THREE.HemisphereLight();
  key = new THREE.DirectionalLight('#ffffff', 1);
  fog = new THREE.FogExp2('#000000', 0.01);
  env: Record<EnvKind, THREE.Texture>;
  readonly shots: Shot[];
  private trim: Partial<Grade>;
  private placed = new Set<Who>();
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
    this.trim = TRIM[mode];
    this.env = skyLight(this.core.renderer);
    const s = this.scene;
    s.fog = this.fog;
    s.add(this.hemi, this.key, this.key.target, this.sky.mesh);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0003;
    this.key.shadow.normalBias = 0.025;
    this.key.shadow.camera.near = 1;
    this.key.shadow.camera.far = 140;
    this.sky.mat.uniforms.uMoonDir.value.copy(MOON_DIR);
    this.world = buildWorld(s);
    // the cast: our own designs, in the house rig (big white round heads, ink stick limbs, small costume bodies)
    this.cast = {
      jerry: new Actor({ body: '#f4f0e6', shirt: '#3f6ab8', hat: 'hair', hatColor: '#5a3a26', hair: '#5a3a26', glasses: true, height: HEIGHT.jerry, seed: 31 }),
      wife: new Actor({ body: '#f7a8b8', shirt: '#ffffff', hat: 'hair', hatColor: '#9a4a2a', hair: '#9a4a2a', dress: '#f7a8b8', blush: true, height: HEIGHT.wife, seed: 32 }),
      fil: new Actor({ body: '#c8a070', shirt: '#ffffff', hat: 'stetson', hatColor: '#efe0b8', hatStripes: '#6a3a22', hair: '#d8d8d8', mustache: true, belly: 0.7, height: HEIGHT.fil, seed: 33 }),
      mil: new Actor({ body: '#8fc0e0', shirt: '#ffffff', hat: 'bun', hatColor: '#cfcad4', hair: '#cfcad4', dress: '#8fc0e0', blush: true, height: HEIGHT.mil, seed: 34 }),
    };
    for (const a of Object.values(this.cast)) {
      s.add(a.mesh, a.blob);
      a.hide();
    }
    this.core.collect(s);
  }

  /** Place a character with its feet at p, facing the camera, in a Pose. */
  put(who: Who, p: THREE.Vector3, pose: Pose, flip = false) {
    const a = this.cast[who];
    a.place(p.x, p.y, p.z, this.core.camera, flip);
    if (this.redraw) a.draw(this.alive(who, pose));
    this.placed.add(who);
  }

  // ---------------------------------------------------------------- what the shots call
  private resetProps() {
    const w = this.world;
    w.car.group.visible = false;
    w.carDust.mesh.visible = false;
    w.sun.visible = false;
    w.fly.visible = false;
    this.stormOn = false; // the dust storm only shows in its own shot (it drifts across the porch otherwise)
    w.setTemp(40);
    w.tile.position.copy(DOMINO);
    w.tile.rotation.set(0, 0.2, 0);
    w.car.clockH.rotation.set(0, -Math.PI / 2, -0.4);
    w.car.clockM.rotation.set(0, -Math.PI / 2, -2.2);
  }
  /** the four at the table on the porch; anyone not named sits quietly */
  sit(t: number, faces: Faces) {
    const base: Record<Who, Pose> = {
      mil: { face: 'neutral', turn: 0.2 },
      fil: { face: 'smug', turn: 0.15 },
      wife: { face: 'neutral', turn: -0.1 },
      jerry: { face: 'neutral', turn: -0.2 },
    };
    for (const who of ['mil', 'fil', 'wife', 'jerry'] as Who[]) this.put(who, SEATS[who], { ...base[who], ...(faces[who] ?? {}) } as Pose);
  }
  /** the Buick with the four in it, somewhere and somehow */
  private seat4(faces: Faces | null) {
    const car = this.world.car;
    car.group.updateMatrixWorld();
    if (!faces) return;
    const seats: Record<Who, THREE.Vector3> = { jerry: car.seat.driver, wife: car.seat.front2, fil: car.seat.back1.clone().add(V(0, -0.1, 0)), mil: car.seat.back2 };
    const base: Record<Who, Pose> = { jerry: { face: 'neutral', arms: 'wheel' }, wife: { face: 'neutral' }, fil: { face: 'neutral' }, mil: { face: 'neutral' } };
    for (const who of ['jerry', 'wife', 'fil', 'mil'] as Who[]) this.put(who, car.at(seats[who]), { ...base[who], ...(faces[who] ?? {}) } as Pose);
  }
  drive(s: number, t: number, faces: Faces = {}) {
    const car = this.world.car;
    const { p, yaw } = roadPath(s);
    car.group.visible = true;
    car.set(p.clone().add(V(0, 0.015 * Math.sin(t * 23), 0)), yaw, s, 0.02 * Math.sin(t * 1.3));
    this.seat4(faces);
  }
  park(d: number, t: number, faces: Faces | null) {
    const car = this.world.car;
    car.group.visible = true;
    car.set(PARK.clone().add(V(0, 0, d)), PARK_YAW, d, 0);
    this.seat4(faces);
    void t;
  }
  /** the dust trail behind the car on the road */
  dust(s: number, t: number) {
    const w = this.world;
    const p = carPt(s, V(-2.9, 0.15, 0));
    w.carDust.mesh.position.copy(p).sub(V(0, 0, 0));
    // the puffs move back at the car's speed: in the world they hang where they were kicked up
    w.carDust.update(t);
    w.carDust.mesh.visible = true;
  }
  sunShow(scale = 1) {
    const s = this.world.sun;
    s.visible = true;
    s.position.copy(this.core.camera.position).addScaledVector(SUN_DIR, 300);
    s.scale.setScalar(90 * scale);
  }
  flyAt(t: number, land = false) {
    const f = this.world.fly;
    f.visible = true;
    const a = t * 7;
    const r = land ? lerp(0.1, 0.0, smoothstep(W.eat, W.ad - 0.2, t)) : 0.12;
    const h = land ? lerp(0.1, 0.035, smoothstep(W.eat, W.ad - 0.2, t)) : 0.1 + 0.03 * Math.sin(t * 5);
    f.position.copy(PLATE).add(V(Math.cos(a) * r - 0.02, h, Math.sin(a) * r));
    f.rotation.set(0.2 * Math.sin(t * 40), -a, 0);
    f.children.forEach((c, i) => {
      if (i > 0) c.rotation.z = Math.sin(t * 120 + i) * 0.8;
    });
  }
  temp(c: number) {
    this.world.setTemp(c);
  }
  tileDrop(t: number, a: number, b: number) {
    const tile = this.world.tile;
    const k = remap(t, a, b);
    const y = t < a ? 0.28 : lerp(0.28, 0, k * k) + (t > b ? Math.abs(Math.sin((t - b) * 18)) * 0.02 * Math.exp(-(t - b) * 8) : 0);
    tile.position.copy(DOMINO).add(V(0.0, y, 0.0));
    tile.rotation.set(0.6 * (1 - k), 0.2 + 1.2 * (1 - k), 0);
  }
  iceBob(t: number) {
    this.world.ice.forEach((m, i) => {
      m.position.y = PITCHER.y + 0.3 + 0.01 * Math.sin(t * 4 + i * 1.7);
      m.rotation.set(t * 0.4 + i, t * 0.3, 0);
    });
  }
  clock(hours: number) {
    const w = this.world;
    w.car.clockH.rotation.set(0, -Math.PI / 2, -(hours / 12) * Math.PI * 2);
    w.car.clockM.rotation.set(0, -Math.PI / 2, -hours * Math.PI * 2);
  }

  /** Nobody is ever still: a slow sway, breathing and a blink every 3.2 s, each actor on his own phase. */
  private alive(who: Who, pose: Pose): Pose {
    const T0 = this.curT;
    const ph = 1.7 * (Object.keys(this.cast).indexOf(who) + 1);
    const closed = pose.face === 'laugh' || pose.face === 'sleepy' || pose.face === 'blow';
    return {
      ...pose,
      tilt: (pose.tilt ?? 0) + 0.05 * Math.sin(T0 * 1.6 + ph) + 0.02 * Math.sin(T0 * 3.3 + 2 * ph),
      lean: (pose.lean ?? 0) + 0.02 * Math.sin(T0 * 1.05 + 3 * ph),
      bob: (pose.bob ?? 0) + 2.5 * Math.sin(T0 * 2.3 + ph),
      blink: pose.blink || (!closed && (T0 + ph * 0.61) % 3.2 < 0.09),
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
    this.sky.mesh.position.copy(cam.pos);
    for (const a of Object.values(this.cast)) {
      (a.colorMat.uniforms.uTint.value as THREE.Color).setRGB(...look.tint);
      (a.colorMat.uniforms.uRim.value as THREE.Color).setRGB(0, 0, 0);
    }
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
    const tc = (globalThis as { __thumbCam?: { pos: number[]; tgt: number[]; fov: number } | null }).__thumbCam;
    const bl = this.blendAt(shot, t);
    const p: Shot = { ...(shot.part ? shot.part(t) : shot), look: bl.look, aperture: bl.aperture };
    const cam = tc ? { pos: V(tc.pos[0], tc.pos[1], tc.pos[2]), tgt: V(tc.tgt[0], tc.tgt[1], tc.tgt[2]), fov: tc.fov } : handheld(shot.cam(t), t, p.hand ?? 1);
    this.aim(this.core.camera, cam);
    this.placed.clear();
    this.curT = t;
    this.resetProps();
    p.act?.(t, this);
    for (const k of Object.keys(this.cast) as Who[]) if (!this.placed.has(k)) this.cast[k].hide();
    this.world.tick(t);
    if (!this.stormOn) this.world.storm.mesh.visible = false;
    this.sky.mat.uniforms.uTime.value = t;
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

  frame(t: number, fps: number, quality: number) {
    const shots = this.shotsAt(t);
    const two = shots.length === 2;
    this.core.begin();
    shots.forEach(([shot, w], li) => {
      this.core.setLayer(two ? li : 0);
      let n = quality > 0 ? shot.blur ?? 2 : 1;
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
      if (m) return blendObj(gradeOf(m.A), gradeOf(m.B), m.k) as Grade;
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
