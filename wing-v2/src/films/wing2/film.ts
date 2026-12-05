// Wing v2: "the round crack-stop hole". An Egyptian-Arabic Short in the channel's house style (round white-head stick
// cast in bright painted 3D sets, a camera that's always moving, one-word captions). Built new from the voice and its
// word times: 38 shots, cut on the picturable word (SHOTLIST.md). The machinery (shots, dissolves, the ink pass and the
// grade) is the kit's; the places, cast and shots are this film's own.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, CastSpec, Pose } from '../../engine/cast';
import { Sky } from '../../engine/sky';
import { clamp01, easeInCubic, easeInOutCubic, easeInOutSine, easeOutBack, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { BAG, BOARD_FACE, buildWorld, CERT, GAUGE_FACE, MECH_SPOT, MOON_DIR, SCREEN, TAG, tipWorld, TUN, W2_ROOT, Wing, World } from './world';
import { APRON, apron, EnvKind, Look, Mode, skyLight, TRIM, TUNNEL } from './looks';
import words from './words.json';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const D = 9 / 30; // a dissolve's length: 9 frames
export interface Cam { pos: THREE.Vector3; tgt: THREE.Vector3; fov?: number; roll?: number }

export interface Shot {
  id: string;
  a: number;
  b: number;
  dissolve?: boolean;
  look: Look;
  cam: (t: number) => Cam;
  act?: (t: number, f: Film) => void;
  hand?: number; // handheld wobble (1 default, 0 locked)
  aperture?: number;
  grade?: (t: number) => Partial<Grade>;
}

// ---------------------------------------------------------------- the word times we cut on
const WORDS = words as Word[];
const T = (i: number) => {
  const w = WORDS[i];
  if (!w) throw new Error(`wing2: no word #${i}`);
  return w.s;
};
export const DURATION = 63.11; // the voice's own length (1893 frames at 30 fps)
const W = {
  see: 0, // شاف شرخ في
  wing: T(3), // جناح الطيارة
  grab: T(5), // فمسك الشنيور
  drill: T(7), // وخرم الجناح
  round: T(9), // خرم مدور
  must: T(11), // الجناح ده لازم يستحمل
  n40: T(15), // 40 ألف رطل ضغط هوا
  before: T(20), // قبل الإقلاع
  orElse: T(22), // وإلا الشركة كلها
  lose: T(25), // هتخسر رخصتها
  licence: T(26),
  chief: T(27), // رئيس المهندسين ضحك بسخرية وقال له
  laugh: T(29),
  said: T(31),
  you: T(33), // أنت عايز تكسر طيارة
  million: T(37), // بمليون دولار
  halves: T(39), // نصين
  mech: T(40), // الميكانيكي الهادي ما ردش بكلمة
  face: T(45), // وشه بارد وكمل شغله
  kept: T(47),
  all: T(49), // كل اللي عمله إنه خرم خرمين كمان
  h2: T(53),
  h3: T(54),
  workers: T(56), // والعمال كلهم ماتوا من الضحك
  chief2: T(61), // رئيس المهندسين زقه على جنب
  shove: T(63),
  weld: T(66), // ولحم جناح تاني
  smooth: T(69), // لحد ما بقى ناعم زي المراية
  mirror: T(73),
  looked: T(75), // وبص للعمال بابتسامة ثقة
  smile: T(77),
  after: T(79), // بعدها نفق الرياح
  ran: T(82), // اشتغل بأقصى سرعة
  max: T(83),
  both: T(85), // الجناحين اتنوا لفوق جامد
  bent: T(86),
  arms: T(89), // والرئيس مربع إيده
  waits: T(92), // ومستني الجناح المخروم
  snapW: T(95), // يطق وينفجر
  sudden: T(97), // فجأة
  welded: T(98), // الجناح الملحوم بتاعه
  his: T(101), // هو اللي اتكسر نصين
  broke: T(103),
  red: T(105), // وش الرئيس احمر
  redW: T(107),
  steam: T(108), // وطلع منه بخار من الصدمة
  idea: T(113), // الفكرة إن الشرخ الحاد عامل بالضبط زي
  notch: T(120), // القطع الصغير اللي في
  bag: T(124), // كيس الشيبسي شدة واحدة
  pull: T(126),
  tear: T(128), // تشقه للآخر
  but: T(130), // لكن الخرم المدور بيموت الطرف الحاد
  kills: T(133),
  spread: T(136), // ويوزع الضغط بالتساوي
  prove: T(139), // عشان يثبت إن الراجل اللي سخروا منه كان صح ساعة ما
  man: T(142),
  right: T(146),
  end: DURATION,
};

/** lip sync on the words */
function mouth(t: number) {
  for (const x of WORDS) {
    if (t < x.s - 0.03 || t >= x.e) continue;
    const k = Math.floor((t - x.s + 0.03) * 15);
    const h = Math.abs(Math.sin(k * 12.9898 + x.s * 78.233) * 43758.5453) % 1;
    return k === 0 ? 2 : h < 0.4 ? 3 : h < 0.65 ? 2 : h < 0.85 ? 4 : 1;
  }
  return 1;
}

// ---------------------------------------------------------------- the cast
type Who = 'mech' | 'chief' | 'wa' | 'wb' | 'wc';
const SPECS: Record<Who, CastSpec> = {
  // the calm mechanic: blue overalls, orange cap
  mech: { body: '#2f6fd8', shirt: '#ffffff', hat: 'cap', hatColor: '#ff8a1a', hair: '#3a2a1e', height: 1.55, seed: 41 },
  // the chief engineer: navy jacket, white hard hat, moustache, round belly
  chief: { body: '#283a6a', shirt: '#ffffff', hat: 'helmet', hatColor: '#f4f4f0', hair: '#5a4030', mustache: true, belly: 0.6, glasses: true, height: 1.62, seed: 42 },
  wa: { body: '#ffb020', shirt: '#ffffff', hat: 'beanie', hatColor: '#e8403a', hair: '#2a1a12', height: 1.5, seed: 43 },
  wb: { body: '#3fb34f', shirt: '#ffffff', hat: 'cap', hatColor: '#1f4fb8', hair: '#2a1a12', mustache: true, height: 1.58, seed: 44 },
  wc: { body: '#ff7a1a', shirt: '#ffffff', hat: 'flatcap', hatColor: '#7a5a3a', hair: '#2a1a12', blush: true, height: 1.45, seed: 45 },
};
const headY = (who: Who) => 0.82 * (SPECS[who].height ?? 1.55);
const headOf = (who: Who, feet: THREE.Vector3) => feet.clone().add(V(0, headY(who), 0));

// where people stand
const CHIEF_A = V(3.15, 0, -0.55); // by the wing, laughing at the mechanic
const WORKERS: Record<'wa' | 'wb' | 'wc', THREE.Vector3> = { wa: V(-0.4, 0, 4.7), wb: V(0.75, 0, 5.15), wc: V(1.85, 0, 4.75) };
const CHIEF_W2 = V(-10.3, 0, 3.45); // behind the welded wing
const T_CHIEF = V(503.4, 0, 3.4); // in the tunnel
const T_MECH = V(496.6, 0, 3.4);
const WORKER_BAG = V(BAG.x, 0, BAG.z - 0.35);

/** a close-up: camera d from the head at bearing a (0 = from +z), aimed a little under the head (face in the upper half) */
function cu(h: THREE.Vector3, d: number, a: number, y = 0.05, fov = 40, down = 0.16): Cam {
  return { pos: h.clone().add(V(Math.sin(a) * d, y, Math.cos(a) * d)), tgt: h.clone().add(V(0, -down, 0)), fov };
}
function mv(t: number, a: number, b: number, p0: THREE.Vector3, p1: THREE.Vector3, ease = easeOutCubic) {
  return p0.clone().lerp(p1, ease(remap(t, a, b)));
}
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
/** a shake that decays after an impact at t0 */
function shake(c: Cam, t: number, t0: number, amp = 0.04, decay = 6) {
  if (t < t0) return c;
  const k = amp * Math.exp(-(t - t0) * decay);
  c.pos = c.pos.clone().add(V(Math.sin(t * 71) * k, Math.sin(t * 53 + 1) * k, 0));
  return c;
}

// The opening frame and the loop: the last shot ends exactly where the first begins.
const OPEN_CAM: Cam = { pos: V(2.85, 2.35, 3.0), tgt: V(0.85, 0.98, 0.3), fov: 42 };
const OPEN_CAM_1: Cam = { pos: V(2.45, 2.1, 2.35), tgt: V(0.75, 1.0, 0.27), fov: 42 };
const MECH_OPEN: Pose = { face: 'neutral', turn: -0.55, look: -0.9, tilt: -0.08 };

// ---------------------------------------------------------------- the shot list (SHOTLIST.md)
function shots(): Shot[] {
  const A = APRON;
  const holeA = () => tipWorld(0).add(V(0, 0.01, 0));
  return [
    {
      id: '01 ots: he sees the crack (push-in)',
      a: W.see, b: W.wing, look: apron(1, 0.5, 6), hand: 0,
      cam: (t) => {
        const k = remap(t, 0, W.wing) * 0.5; // linear: the loop arrives moving at this speed
        return { pos: OPEN_CAM.pos.clone().lerp(OPEN_CAM_1.pos, k), tgt: OPEN_CAM.tgt.clone().lerp(OPEN_CAM_1.tgt, k), fov: 42 };
      },
      act: (t, f) => {
        f.holesShown(0);
        f.put('mech', MECH_SPOT, MECH_OPEN);
      },
    },
    {
      id: '02 macro: the crack in the wing',
      a: W.wing, b: W.grab, look: apron(0.5, 0.3, 3),
      cam: (t) => ({ pos: mv(t, W.wing, W.grab, V(1.45, 1.9, 1.15), V(1.05, 1.55, 0.75)), tgt: V(0.32, 1.04, 0.2), fov: 40 }),
      act: (t, f) => f.holesShown(0),
    },
    {
      id: '03 low tilt up: he grabs the drill',
      a: W.grab, b: W.drill, look: apron(2, 0.8, 4),
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.grab, W.drill));
        return { pos: V(lerp(3.05, 2.95, k), lerp(0.45, 0.6, k), lerp(2.7, 2.45, k)), tgt: V(1.95, lerp(0.9, 1.35, k), 0.75), fov: 46 };
      },
      act: (t, f) => {
        f.holesShown(0);
        const k = smoothstep(W.grab, W.grab + 0.35, t);
        f.put('mech', MECH_SPOT, { face: 'determined', turn: 0.15, arms: 'raise', armsFrom: 'down', armsK: k });
        f.holdTool('drill', 'mech', MECH_SPOT, -215, 268, 0, 0.6 * (1 - k) + 0.25);
      },
    },
    {
      id: '04 macro: the drill bites the wing',
      a: W.drill, b: W.round, look: apron(0.6, 0.3, 3),
      cam: (t) => ({ pos: mv(t, W.drill, W.round, V(1.85, 1.9, 1.45), V(1.65, 1.75, 1.2)), tgt: holeA().add(V(0, 0.15, 0)), fov: 42 }),
      act: (t, f) => {
        const down = smoothstep(W.drill, W.drill + 0.3, t);
        f.drillAt(holeA(), t, 0.12 * (1 - down));
        f.holesShown(t > W.drill + 0.55 ? 1 : 0, t);
        f.sparkBurst(holeA(), t, W.drill + 0.15, W.round, '#ffb040');
      },
    },
    {
      id: '05 macro: a round hole',
      a: W.round, b: W.must, look: apron(0.6, 0.3, 3),
      cam: (t) => ({ pos: mv(t, W.round, W.must, V(1.25, 2.1, 0.85), V(1.0, 1.72, 0.55)), tgt: holeA(), fov: 40 }),
      act: (t, f) => f.holesShown(1),
    },
    {
      id: '06 wide: the plane on the apron',
      a: W.must, b: W.n40, look: apron(2, -2, 16),
      cam: (t) => ({ pos: mv(t, W.must, W.n40, V(12.0, 2.1, 10.5), V(11.0, 2.3, 9.4), easeInOutSine), tgt: V(1.5, 3.0, -5), fov: 50 }),
      act: (t, f) => {
        f.holesShown(1);
        f.put('mech', MECH_SPOT, { face: 'neutral', turn: -0.4, look: -0.6 });
        f.needle(0);
      },
    },
    {
      id: '07 macro: the gauge climbs to 40,000 LB',
      a: W.n40, b: W.before, look: apron(-2.2, 2.2, 3),
      cam: (t) => ({ pos: mv(t, W.n40, W.before, V(-1.85, 1.55, 5.9), V(-2.1, 1.5, 5.1)), tgt: GAUGE_FACE.clone().add(V(0, -0.45, 0)), fov: 42 }),
      act: (t, f) => f.needle(easeInOutCubic(remap(t, W.n40, W.n40 + 1.2))),
    },
    {
      id: '08 low tilt up: before takeoff',
      a: W.before, b: W.orElse, look: apron(10, -2, 10),
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.before, W.orElse));
        return { pos: V(13.6, 0.35, 4.2), tgt: V(lerp(11.6, 9.0, k), lerp(1.3, 2.4, k), lerp(-1, -4.5, k)), fov: 50 };
      },
      act: (t, f) => f.needle(1),
    },
    {
      id: '09 push-in: or else the whole company',
      a: W.orElse, b: W.lose, look: apron(0, -12, 14),
      cam: (t) => ({ pos: mv(t, W.orElse, W.lose, V(0, 5.5, 12), V(0, 9.5, 1.5), easeInCubic), tgt: V(0, 12.4, -13.45), fov: 46 }),
    },
    {
      id: '10 macro: the licence gets REVOKED',
      a: W.lose, b: W.chief, look: apron(-7.5, 1, 3),
      cam: (t) => shake({ pos: mv(t, W.lose, W.chief, V(-7.35, 1.45, 4.3), V(-7.47, 1.42, 3.7)), tgt: CERT.clone().add(V(0, -0.3, 0)), fov: 42 }, t, W.licence + 0.12, 0.025),
      act: (t, f) => f.stampAt(t, W.licence - 0.05),
    },
    {
      id: '11 low tilt up: the chief engineer laughs',
      a: W.chief, b: W.you, look: apron(3, 0, 5),
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.chief, W.said));
        const h = headOf('chief', CHIEF_A);
        return { pos: V(lerp(4.25, 4.0, k), lerp(0.3, 0.55, k), lerp(1.55, 1.25, k)), tgt: h.clone().add(V(0, lerp(-0.7, -0.1, k), 0)), fov: 48 };
      },
      act: (t, f) => {
        const laughing = t >= W.laugh - 0.1;
        f.put('chief', CHIEF_A, {
          face: laughing ? 'laugh' : 'smug',
          arms: laughing ? 'belly' : 'hips',
          emanata: laughing ? 1 : 0,
          bob: laughing ? 10 * Math.abs(Math.sin(t * 14)) : 0,
          lean: laughing ? -0.06 + 0.04 * Math.sin(t * 9) : 0,
          talk: t > W.said ? mouth(t) : undefined,
          turn: -0.2,
        });
      },
    },
    {
      id: '12 two-shot: you want to break a plane?',
      a: W.you, b: W.million, look: apron(2.5, 0, 5),
      cam: (t) => {
        const k = easeOutCubic(remap(t, W.you, W.million));
        const h = headOf('chief', CHIEF_A);
        return { pos: V(lerp(2.3, 2.4, k), lerp(1.55, 1.5, k), lerp(4.6, 4.2, k)), tgt: V(2.35, 1.05, 0.3), fov: 50 };
      },
      act: (t, f) => {
        f.holesShown(1);
        f.put('chief', CHIEF_A, { face: 'angry', arms: 'point', talk: mouth(t), turn: -0.45, emanata: 0.5 }, true);
        f.put('mech', V(1.55, 0, 1.2), { face: 'neutral', turn: 0.5, look: 0.8 });
      },
    },
    {
      id: '13 macro: the $1,000,000 tag rips in two',
      a: W.million, b: W.mech, look: apron(8.5, -4.5, 3),
      cam: (t) => shake({ pos: mv(t, W.million, W.mech, V(8.7, 0.9, -1.75), V(8.6, 0.92, -2.2)), tgt: TAG.clone().add(V(0, -0.32, 0)), fov: 40 }, t, W.halves + 0.05, 0.015),
      act: (t, f) => f.tagRip(t, W.halves + 0.02),
    },
    {
      id: '14 push-in: the calm mechanic says nothing',
      a: W.mech, b: W.face, look: apron(1.8, 0.6, 5),
      cam: (t) => {
        const h = headOf('mech', MECH_SPOT);
        return { pos: mv(t, W.mech, W.face, V(2.9, 1.35, 3.9), V(2.35, 1.3, 2.45), easeInOutSine), tgt: h.clone().add(V(-0.1, -0.25, 0)), fov: 42 };
      },
      act: (t, f) => {
        f.holesShown(1);
        f.put('mech', MECH_SPOT, { face: 'neutral', turn: -0.3, look: -0.7 });
        f.put('chief', CHIEF_A, { face: 'laugh', arms: 'point', emanata: 0.6, turn: -0.5, bob: 8 * Math.abs(Math.sin(t * 12)) });
      },
    },
    {
      id: '15 ecu: a cold face, back to work',
      a: W.face, b: W.all, look: apron(1.8, 0.6, 4),
      cam: (t) => cu(headOf('mech', MECH_SPOT), lerp(1.75, 1.4, easeOutCubic(remap(t, W.face, W.all))), 0.42, 0.05, 38, 0.1),
      act: (t, f) => {
        const back = t >= W.kept + 0.15;
        f.holesShown(1);
        f.put('mech', MECH_SPOT, { face: back ? 'determined' : 'sleepy', turn: back ? -0.7 : 0.1, look: back ? -1 : 0, arms: back ? 'point' : 'down', armsFrom: 'down', armsK: smoothstep(W.kept, W.kept + 0.4, t) });
      },
    },
    {
      id: '16 macro: two more holes',
      a: W.all, b: W.workers, look: apron(0.4, 0.3, 3),
      cam: (t) => ({ pos: mv(t, W.all, W.workers, V(1.3, 2.15, 1.25), V(1.05, 1.85, 0.95)), tgt: V(0.42, 1.04, 0.22), fov: 42 }),
      act: (t, f) => {
        const B = tipWorld(1).add(V(0, 0.01, 0));
        const C = tipWorld(2).add(V(0, 0.01, 0));
        const n = 1 + (t > W.h2 + 0.12 ? 1 : 0) + (t > W.h3 + 0.35 ? 1 : 0);
        f.holesShown(n, t);
        if (t < W.h3) {
          f.drillAt(B, t, 0.12 * (1 - smoothstep(W.all, W.all + 0.35, t)));
          f.sparkBurst(B, t, W.all + 0.3, W.h3, '#ffb040');
        } else {
          f.drillAt(C, t, 0.12 * (1 - smoothstep(W.h3, W.h3 + 0.2, t)) + 0.12 * smoothstep(W.h3 + 0.6, W.h3 + 0.9, t));
          f.sparkBurst(C, t, W.h3 + 0.1, W.h3 + 0.55, '#ffb040');
        }
      },
    },
    {
      id: '17 wide: the workers die laughing',
      a: W.workers, b: W.chief2, look: apron(0.8, 4, 7),
      cam: (t) => ({ pos: mv(t, W.workers, W.chief2, V(0.6, 1.45, 9.6), V(0.7, 1.35, 8.6), easeInOutSine), tgt: V(0.6, 1.0, 4.2), fov: 46 }),
      act: (t, f) => {
        f.holesShown(3);
        f.put('mech', MECH_SPOT, { face: 'determined', turn: -0.6, look: -1, arms: 'point' });
        (['wa', 'wb', 'wc'] as const).forEach((w, i) => {
          const ph = t * (9 + i) + i;
          const fall = w === 'wb' ? smoothstep(W.workers + 0.7, W.workers + 1.3, t) : 0;
          f.put(w, WORKERS[w], {
            face: 'laugh',
            arms: i === 1 ? 'belly' : i === 0 ? 'point' : 'belly',
            emanata: 1,
            bob: 12 * Math.abs(Math.sin(ph)),
            lean: (i === 0 ? -0.12 : 0.1) * Math.sin(ph * 0.5) - fall * 0.5,
            turn: i === 0 ? 0.4 : i === 2 ? -0.4 : 0,
          });
        });
      },
    },
    {
      id: '18 two-shot: the chief shoves him aside',
      a: W.chief2, b: W.weld, look: apron(2.2, 0.8, 5),
      cam: (t) => ({ pos: mv(t, W.chief2, W.weld, V(2.55, 1.45, 5.0), V(2.4, 1.35, 4.3), easeInOutSine), tgt: V(2.0, 1.0, 0.7), fov: 46 }),
      act: (t, f) => {
        f.holesShown(3);
        const walk = remap(t, W.chief2, W.shove);
        const cp = V(lerp(4.2, 2.6, easeInOutSine(walk)), 0, lerp(0.2, 0.75, walk));
        const push = smoothstep(W.shove - 0.05, W.shove + 0.3, t);
        f.put('chief', cp, { face: push > 0 ? 'angry' : 'smug', arms: push > 0.1 ? 'point' : 'hips', walk: walk < 1 ? t * 2 : undefined, flush: 0.15, turn: -0.4 }, true);
        const mp = MECH_SPOT.clone().add(V(-0.95 * easeOutCubic(push), 0, 0.35 * push));
        f.put('mech', mp, { face: push > 0.2 ? 'worried' : 'determined', lean: 0.35 * Math.sin(Math.PI * push), turn: -0.6, arms: push > 0.2 ? 'flail' : 'point', phase: t });
      },
    },
    {
      id: '19 macro: he welds another wing',
      a: W.weld, b: W.smooth, look: apron(-10.5, 4.5, 3),
      cam: (t) => ({ pos: mv(t, W.weld, W.smooth, V(-8.6, 1.75, 7.6), V(-8.9, 1.65, 6.9)), tgt: V(-10.1, 1.25, 4.3), fov: 44 }),
      act: (t, f) => {
        const p = V(-9.75 + 0.12 * Math.sin(t * 3), W2_ROOT.y + 0.07, 4.05);
        f.put('chief', CHIEF_W2, { face: 'determined', arms: 'point', turn: 0.3, look: 0.5 });
        f.torchAt(f.rigPoint('chief', CHIEF_W2, 235, 428), p);
        f.sparkBurst(p, t, W.weld, W.smooth, '#ffb040', 2);
      },
    },
    {
      id: '20 orbit: smooth as a mirror',
      a: W.smooth, b: W.looked, look: apron(-10.5, 4, 5),
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.smooth, W.looked));
        const a = lerp(0.45, -0.3, k);
        const c = V(-10.4, 1.35, 4.3);
        return { pos: c.clone().add(V(Math.sin(a) * 3.0, lerp(0.22, 0.12, k), Math.cos(a) * 3.0)), tgt: c, fov: 44 };
      },
      act: (t, f) => {
        f.glints(t, W.mirror - 0.1);
        f.put('chief', CHIEF_W2, { face: 'smug', arms: 'hips', turn: 0.2, look: 0.6 });
      },
    },
    {
      id: '21 ecu: he looks at the workers, a confident smile',
      a: W.looked, b: W.after, look: apron(-10.3, 3, 4),
      cam: (t) => cu(headOf('chief', CHIEF_W2), lerp(1.8, 1.4, easeOutCubic(remap(t, W.looked, W.after))), lerp(0.25, -0.1, remap(t, W.looked, W.after)), 0.05, 38, 0.06),
      act: (t, f) => {
        const k = smoothstep(W.looked, W.looked + 0.4, t);
        f.put('chief', CHIEF_W2, { face: t > W.smile - 0.1 ? 'smug' : 'smirk', turn: lerp(0.1, -0.7, k), look: lerp(0, -1, k), tilt: 0.06 * k, arms: 'hips' });
      },
    },
    {
      id: '22 wide (dissolve): the wind tunnel',
      a: W.after, b: W.ran, look: TUNNEL, dissolve: true,
      cam: (t) => ({ pos: mv(t, W.after - D, W.ran, V(500.4, 8.4, 13.0), V(500.3, 7.8, 11.4), easeInOutSine), tgt: V(500, 1.6, -5), fov: 56 }),
      act: (t, f) => f.tunnel(t),
    },
    {
      id: '23 macro: full speed on the screen',
      a: W.ran, b: W.both, look: TUNNEL,
      cam: (t) => {
        const n = V(Math.sin(-0.35), 0, Math.cos(-0.35));
        return { pos: SCREEN.clone().addScaledVector(n, lerp(2.9, 2.3, easeOutCubic(remap(t, W.ran, W.both)))).add(V(-0.1, -0.15, 0)), tgt: SCREEN.clone().add(V(0, -0.3, 0)), fov: 42 };
      },
      act: (t, f) => f.tunnel(t),
    },
    {
      id: '24 crane up: both wings bend up hard',
      a: W.both, b: W.arms, look: TUNNEL,
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.both, W.arms));
        return { pos: V(500, lerp(1.3, 6.2, k), lerp(15.5, 15.0, k)), tgt: V(500, lerp(2.6, 1.9, k), 0), fov: 62 };
      },
      act: (t, f) => f.tunnel(t),
    },
    {
      id: '25 medium: the chief crosses his arms',
      a: W.arms, b: W.waits, look: TUNNEL,
      cam: (t) => ({ pos: mv(t, W.arms, W.waits, V(502.5, 1.35, 6.4), V(502.75, 1.3, 5.7), easeInOutSine), tgt: headOf('chief', T_CHIEF).add(V(-0.2, -0.45, 0)), fov: 46 }),
      act: (t, f) => {
        f.tunnel(t);
        f.put('chief', T_CHIEF, { face: 'smug', arms: 'cross', armsFrom: 'hips', armsK: smoothstep(W.arms, W.arms + 0.45, t), turn: -0.35, look: -0.6 });
      },
    },
    {
      id: '26 push-in: waiting for the drilled wing',
      a: W.waits, b: W.snapW, look: TUNNEL,
      cam: (t) => {
        const h = f0().t1Point(0.7);
        return { pos: mv(t, W.waits, W.snapW, V(497.9, h.y + 1.6, 3.4), V(496.9, h.y + 1.0, 2.1), easeInOutSine), tgt: h, fov: 44 };
      },
      act: (t, f) => f.tunnel(t),
    },
    {
      id: '27 ecu: snap... explode...',
      a: W.snapW, b: W.sudden, look: TUNNEL,
      cam: (t) => cu(headOf('chief', T_CHIEF), lerp(1.8, 1.4, easeInOutSine(remap(t, W.snapW, W.sudden))), -0.35, 0.08, 38, 0.06),
      act: (t, f) => {
        f.tunnel(t);
        f.put('chief', T_CHIEF, { face: 'smirk', arms: 'cross', turn: -0.6, look: -1, tilt: 0.05 * Math.sin(t * 2) });
      },
    },
    {
      id: '28 push-in: suddenly, HIS welded wing cracks',
      a: W.sudden, b: W.his, look: TUNNEL,
      cam: (t) => {
        const h = f0().t2Point(0.52);
        const c = { pos: mv(t, W.sudden, W.his, V(504.7, h.y + 2.3, 3.8), V(504.1, h.y + 1.6, 2.6), easeInCubic), tgt: h, fov: 44 };
        return shake(c, t, W.sudden + 0.05, 0.02);
      },
      act: (t, f) => f.tunnel(t),
    },
    {
      id: '29 wide: it snaps in half',
      a: W.his, b: W.red, look: TUNNEL,
      cam: (t) => shake({ pos: mv(t, W.his, W.red, V(503.9, 2.0, 7.2), V(503.8, 2.4, 7.8)), tgt: V(503.4, 2.7, 0), fov: 56 }, t, W.broke + 0.05, 0.12, 4),
      act: (t, f) => {
        f.tunnel(t);
        f.put('chief', T_CHIEF, { face: t > W.broke + 0.1 ? 'shock' : 'smirk', arms: t > W.broke + 0.1 ? 'up' : 'cross', emanata: t > W.broke + 0.1 ? 1 : 0, turn: -0.3, squash: t > W.broke + 0.1 ? 1 + 0.08 * Math.exp(-(t - W.broke) * 5) : 1 });
      },
    },
    {
      id: '30 ecu: the chief goes red',
      a: W.red, b: W.steam, look: TUNNEL,
      cam: (t) => cu(headOf('chief', T_CHIEF), lerp(1.7, 1.4, easeOutCubic(remap(t, W.red, W.steam))), -0.15, 0.05, 38, 0.06),
      act: (t, f) => {
        f.tunnel(t);
        f.put('chief', T_CHIEF, { face: 'shock', flush: easeOutCubic(remap(t, W.redW - 0.15, W.redW + 0.3)), flushColor: '#e8303a', emanata: 1, turn: -0.1 });
      },
    },
    {
      id: '31 ecu: steam from the shock',
      a: W.steam, b: W.idea, look: TUNNEL,
      cam: (t) => cu(headOf('chief', T_CHIEF).add(V(0, 0.2, 0)), lerp(1.5, 1.3, remap(t, W.steam, W.idea)), -0.1, 0.0, 42, 0.18),
      act: (t, f) => {
        f.tunnel(t);
        f.put('chief', T_CHIEF, { face: 'angry', flush: 1, flushColor: '#e8303a', emanata: 1, shake: 6 * Math.sin(t * 60), turn: -0.05, arms: 'flail', phase: t });
        f.steamFrom(headOf('chief', T_CHIEF), t, W.steam);
      },
    },
    {
      id: '32 macro: the idea: a sharp crack (board)',
      a: W.idea, b: W.notch, look: apron(6.5, 7.5, 4), dissolve: true,
      cam: (t) => ({ pos: mv(t, W.idea - D, W.notch, V(6.5, 1.6, 12.2), V(6.55, 1.55, 11.4), easeInOutSine), tgt: BOARD_FACE.clone().add(V(0, -0.35, 0)), fov: 42 }),
      act: (t, f) => f.boardPhase(remap(t, W.idea + 0.6, W.notch - 0.2)),
    },
    {
      id: '33 macro: the little notch on a chip bag',
      a: W.notch, b: W.bag, look: apron(-4, 6.8, 3),
      cam: (t) => ({ pos: mv(t, W.notch, W.bag, V(-4.0, 1.05, 7.75), V(-4.1, 1.03, 7.45)), tgt: V(-4.1, 0.93, 6.8), fov: 40 }),
      act: (t, f) => {
        f.bagState(t, 0);
        f.put('wa', WORKER_BAG, { face: 'neutral', arms: 'belly' });
      },
    },
    {
      id: '34 medium: the chip bag, one pull',
      a: W.bag, b: W.tear, look: apron(-4, 6.8, 4),
      cam: (t) => ({ pos: mv(t, W.bag, W.tear, V(-3.85, 1.3, 8.9), V(-3.9, 1.22, 8.3), easeInOutSine), tgt: V(-4.0, 1.05, 6.6), fov: 44 }),
      act: (t, f) => {
        const pull = smoothstep(W.pull, W.pull + 0.25, t);
        f.bagState(t, 0, pull);
        f.put('wa', WORKER_BAG, { face: pull > 0 ? 'determined' : 'smirk', arms: 'belly', emanata: pull, tilt: -0.05 * pull, look: -0.4 });
      },
    },
    {
      id: '35 macro: it tears all the way',
      a: W.tear, b: W.but, look: apron(-4, 6.8, 3),
      cam: (t) => shake({ pos: mv(t, W.tear, W.but, V(-3.95, 1.0, 8.35), V(-3.98, 1.0, 8.0)), tgt: V(-4.0, 0.95, 6.8), fov: 44 }, t, W.tear + 0.45, 0.02),
      act: (t, f) => {
        f.bagState(t, remap(t, W.tear + 0.02, W.tear + 0.42), 1);
        f.put('wa', WORKER_BAG, { face: t > W.tear + 0.45 ? 'shock' : 'determined', arms: 'belly', emanata: 1 });
      },
    },
    {
      id: '36 push-in: but the round hole kills the sharp tip',
      a: W.but, b: W.spread, look: apron(0.6, 0.3, 3),
      cam: (t) => ({ pos: mv(t, W.but, W.spread, V(1.25, 1.95, 1.05), V(0.82, 1.32, 0.36), easeInOutSine), tgt: holeA(), fov: 40 }),
      act: (t, f) => {
        f.holesShown(3);
        f.tipGlowAt(t < W.kills ? 1 : 1 - smoothstep(W.kills, W.kills + 0.6, t), t);
      },
    },
    {
      id: '37 crane up: it spreads the pressure evenly (board)',
      a: W.spread, b: W.prove, look: apron(6.5, 7.5, 4),
      cam: (t) => {
        const k = easeInOutSine(remap(t, W.spread, W.prove));
        return { pos: V(6.5, lerp(1.1, 2.2, k), lerp(11.8, 11.4, k)), tgt: BOARD_FACE.clone().add(V(0, lerp(-0.45, -0.25, k), 0)), fov: 42 };
      },
      act: (t, f) => f.boardPhase(t < W.spread + 0.35 ? 1.8 : 2 + remap(t, W.spread + 0.35, W.prove - 0.3)),
    },
    {
      id: '38 held: the man they mocked was right ... loops to 01',
      a: W.prove, b: W.end, look: apron(1.5, 0.6, 6), hand: 0,
      cam: (t) => {
        // a low hero framing on the mechanic, then up and round to the opening frame, arriving at the opening's speed
        const h = headOf('mech', MECH_SPOT);
        const start: Cam = { pos: V(3.35, 0.75, 3.9), tgt: h.clone().add(V(0, -0.15, 0)), fov: 44 };
        const k = remap(t, W.right - 0.35, W.end);
        const e = k * k * (3 - 2 * k) * 0.6 + k * 0.4; // ease in, arrive with some speed
        const drift = mv(t, W.prove, W.right, V(0, 0, 0), V(-0.25, 0.12, -0.35), easeInOutSine);
        const p0 = start.pos.clone().add(drift);
        return { pos: p0.lerp(OPEN_CAM.pos, e), tgt: start.tgt.clone().lerp(OPEN_CAM.tgt, e), fov: lerp(44, 42, e) };
      },
      act: (t, f) => {
        f.holesShown(0); // a new day, a new crack: the loop
        f.loopClock = true;
        const back = smoothstep(W.right + 0.2, W.right + 0.6, t);
        f.put('mech', MECH_SPOT, back > 0.5 ? MECH_OPEN : { face: 'smug', turn: 0.15, look: 0.2, arms: 'hips' });
        if (t < W.right + 0.4) {
          (['wa', 'wb', 'wc'] as const).forEach((w, i) => f.put(w, WORKERS[w].clone().add(V(-0.5, 0, -1.2 - i * 0.2)), { face: 'shock', emanata: 0.8, turn: 0.3, arms: i === 1 ? 'up' : 'down' }));
        }
      },
    },
  ];
}

// the film instance, for camera functions that read the world (set in the constructor)
let FILM: Film | null = null;
const f0 = () => FILM!;

function blendObj(a: object, b: object, k: number): object {
  const A = a as Record<string, unknown>;
  const B = b as Record<string, unknown>;
  const o: Record<string, unknown> = { ...(k < 0.5 ? A : B) };
  for (const key of Object.keys(B)) {
    const x = A[key];
    const y = B[key];
    if (typeof x === 'number' && typeof y === 'number') o[key] = lerp(x, y, k);
    else if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x) && !(x instanceof THREE.Vector3)) o[key] = blendObj(x, y, k);
  }
  return o;
}

// ---------------------------------------------------------------- the film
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
  private curT = 0;
  loopClock = false;

  static create(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }, mode: Mode) {
    return new Film(canvas, o, mode);
  }

  private constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }, mode: Mode) {
    FILM = this;
    this.core = new Core(canvas, o);
    this.shots = shots();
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
    this.cast = {} as Record<Who, Actor>;
    for (const k of Object.keys(SPECS) as Who[]) {
      const a = new Actor(SPECS[k]);
      this.cast[k] = a;
      s.add(a.mesh, a.blob);
      a.hide();
    }
    this.core.collect(s);
  }

  /** place a character, feet at p, facing the camera */
  put(who: Who, p: THREE.Vector3, pose: Pose, flip = false) {
    const a = this.cast[who];
    a.place(p.x, p.y, p.z, this.core.camera, flip);
    a.draw(this.alive(who, pose));
    this.placed.add(who);
  }

  /** where a canvas point of a character's rig sits in the world (x px right of centre, y px down; feet at y 1000) */
  rigPoint(who: Who, feet: THREE.Vector3, xpx: number, ypx: number, flip = false) {
    const s = (SPECS[who].height ?? 1.55) / 832;
    const c = this.core.camera.position;
    const th = Math.atan2(c.x - feet.x, c.z - feet.z);
    const right = V(Math.cos(th), 0, -Math.sin(th)).multiplyScalar(flip ? -1 : 1);
    return feet.clone().addScaledVector(right, xpx * s).add(V(0, (1000 - ypx) * s, 0)).add(V(Math.sin(th), 0, Math.cos(th)).multiplyScalar(0.05));
  }

  // ------------------------------------------------ props the shots call
  private resetProps() {
    const w = this.world;
    w.drill.visible = false;
    w.torch.visible = false;
    w.sparks.visible = false;
    w.steam.forEach((m) => (m.visible = false));
    w.tipGlow.visible = false;
    w.stamp.visible = false;
    w.w2Glint.forEach((g) => (g.visible = false));
    w.bag.chips.visible = false;
    w.debris.visible = false;
    w.flash.visible = false;
    w.holes.forEach((h) => (h.visible = true));
    this.needle(1);
    this.tagRip(0, 1);
    this.bagState(0, 0, 0);
    this.loopClock = false;
  }
  holesShown(n: number, t = 0) {
    this.world.holes.forEach((h, i) => {
      h.visible = i < n;
      void t;
    });
  }
  needle(k: number) {
    // 0 -> 0 LB, 1 -> 40,000 LB (see world: the dial's 270 degrees run 0 to 50K)
    const deg = lerp(135, -81, k) + (k > 0.98 ? 1.5 * Math.sin(this.curT * 30) : 0);
    this.world.needle.rotation.set(0, 0, (deg * Math.PI) / 180);
  }
  stampAt(t: number, t0: number) {
    const s = this.world.stamp;
    if (t < t0) return;
    s.visible = true;
    const k = remap(t, t0, t0 + 0.14);
    s.scale.setScalar(lerp(2.6, 1, easeInCubic(k)));
    (s.material as THREE.MeshBasicMaterial).opacity = lerp(0.2, 1, k);
  }
  tagRip(t: number, t0: number) {
    const { tagL, tagR } = this.world;
    const k = t < t0 ? 0 : t - t0;
    const sw = 0.06 * Math.sin(this.curT * 2.2);
    tagL.position.copy(TAG).add(V(-0.25 * k, -1.4 * k * k, 0.05 * k));
    tagR.position.copy(TAG).add(V(0.35 * k, -1.8 * k * k, 0.1 * k));
    tagL.rotation.set(0, 0, sw + 1.1 * k);
    tagR.rotation.set(0, 0, sw - 1.6 * k);
  }
  holdTool(which: 'drill', who: Who, feet: THREE.Vector3, xpx: number, ypx: number, _ry = 0, tilt = 0) {
    const d = this.world.drill;
    d.visible = true;
    d.position.copy(this.rigPoint(who, feet, xpx, ypx));
    d.lookAt(this.core.camera.position);
    d.rotateY(-Math.PI / 2 + 0.5);
    d.rotateZ(tilt);
    void which;
  }
  /** the drill bit straight down onto p, `up` metres above it, buzzing */
  drillAt(p: THREE.Vector3, t: number, up: number) {
    const d = this.world.drill;
    d.visible = true;
    d.rotation.set(0, 0.6, -Math.PI / 2);
    d.position.copy(p).add(V(0.004 * Math.sin(t * 90), 0.45 + up, 0.004 * Math.cos(t * 77)));
  }
  /** the torch's handle in the hand, its flame reaching to p */
  torchAt(hand: THREE.Vector3, p: THREE.Vector3) {
    const tc = this.world.torch;
    tc.visible = true;
    const dir = p.clone().sub(hand);
    const len = dir.length();
    tc.position.copy(hand).addScaledVector(dir.normalize(), Math.max(0, len - 0.36));
    tc.lookAt(p);
  }
  private m4 = new THREE.Matrix4();
  sparkBurst(p: THREE.Vector3, t: number, a: number, b: number, color: string, speed = 1) {
    if (t < a || t > b) return;
    const sp = this.world.sparks;
    sp.visible = true;
    const c = new THREE.Color(color).multiplyScalar(color === '#d8dde6' ? 1.6 : 5);
    (sp.material as THREE.MeshBasicMaterial).color.copy(c);
    for (let i = 0; i < sp.count; i++) {
      const life = 0.35;
      const age = ((t - a) * speed + (i / sp.count) * life) % life;
      const h = Math.sin(i * 12.9898) * 43758.5453;
      const r1 = h - Math.floor(h);
      const r2 = (h * 7.13) % 1;
      const ang = r1 * Math.PI * 2;
      const v = (0.8 + r2 * 1.4) * speed;
      const pos = p.clone().add(V(Math.cos(ang) * v * age, 0.02 + v * 0.8 * age - 4.9 * age * age, Math.sin(ang) * v * age));
      this.m4.makeTranslation(pos.x, pos.y, pos.z);
      sp.setMatrixAt(i, this.m4);
    }
    sp.instanceMatrix.needsUpdate = true;
  }
  glints(t: number, t0: number) {
    this.world.w2Glint.forEach((g, i) => {
      const k = Math.max(0, Math.sin((t - t0 - i * 0.25) * 5));
      g.visible = t > t0 - 0.6;
      g.scale.setScalar(0.2 + 1.1 * k);
      g.lookAt(this.core.camera.position);
      g.rotateZ(t * 1.5);
    });
  }
  steamFrom(h: THREE.Vector3, t: number, t0: number) {
    this.world.steam.forEach((m, i) => {
      const life = 0.9;
      const age = (t - t0 + i * (life / this.world.steam.length)) % life;
      if (t < t0) return;
      m.visible = true;
      const side = i % 2 ? 1 : -1;
      m.position.copy(h).add(V(side * (0.18 + age * 0.3), 0.28 + age * 0.9, 0));
      m.scale.setScalar(0.4 + age * 1.6);
    });
  }
  tipGlowAt(k: number, t: number) {
    const g = this.world.tipGlow;
    g.visible = k > 0.01;
    g.scale.setScalar(0.8 + 0.25 * Math.sin(t * 12));
    (g.material as THREE.MeshBasicMaterial).opacity = k;
  }
  boardPhase(p: number) {
    this.world.board.set(p);
  }
  /** tear: 0..1 how far the tear has run from the notch; pull: 0..1 the hands' tug */
  bagState(t: number, tear: number, pull = 0) {
    const b = this.world.bag;
    b.group.position.copy(BAG).add(V(0, 0.02 * pull * Math.sin(t * 40), 0));
    b.tear.visible = tear > 0.001;
    b.tear.scale.x = Math.max(0.001, tear);
    const fly = tear >= 1 ? t - (W.tear + 0.42) : -1;
    if (fly > 0) {
      b.top.position.set(0.25 * fly, 0.2 + 1.6 * fly - 3 * fly * fly, 0.1 * fly);
      b.top.rotation.set(0, 0, -2.5 * fly);
      b.chips.visible = true;
      for (let i = 0; i < b.chips.count; i++) {
        const h = Math.sin(i * 91.7) * 1000;
        const r1 = h - Math.floor(h);
        const r2 = (h * 3.7) % 1;
        const a = r1 * Math.PI * 2;
        const v = 0.9 + Math.abs(r2) * 1.2;
        this.m4.compose(V(Math.cos(a) * 0.4 * v * fly, 0.22 + 2.2 * v * fly - 4.9 * fly * fly, Math.sin(a) * 0.3 * v * fly + 0.06), new THREE.Quaternion().setFromEuler(new THREE.Euler(i, fly * 8 + i, 0)), V(1.3, 0.35, 1));
        b.chips.setMatrixAt(i, this.m4);
      }
      b.chips.instanceMatrix.needsUpdate = true;
    } else {
      b.top.position.set(-0.004 * pull, 0.2 + 0.012 * pull, 0);
      b.top.rotation.set(0, 0, 0.03 * pull);
    }
  }

  // ------------------------------------------------ the wind tunnel at time t
  private lifts(t: number) {
    const on = smoothstep(W.both - 0.1, W.bent + 0.35, t);
    const trem = 0.05 * Math.sin(t * 23) + 0.03 * Math.sin(t * 37);
    const l1 = on * (1.25 + trem);
    const l2 = on * (1.25 + 0.06 * Math.sin(t * 19 + 1)) + (t > W.sudden ? 0.15 * smoothstep(W.sudden, W.broke, t) : 0);
    return { l1, l2, on };
  }
  /** a point on T1's top at span fraction u (mid-chord, with its bend) */
  t1Point(u: number) {
    const w = this.world;
    const { l1 } = this.lifts(this.curT);
    const p = V(-u * 0.9 - 0.05, w.t1.topAt(u) + Wing.lift(u, l1) + 0.02, u * w.t1.span);
    w.t1Group.updateMatrixWorld(true);
    return w.t1.group.localToWorld(p);
  }
  t2Point(u: number) {
    const w = this.world;
    const { l2 } = this.lifts(this.curT);
    const p = V(-u * 0.9, w.t2.topAt(u) + Wing.lift(u, l2) + 0.02, u * w.t2.span);
    w.t2Group.updateMatrixWorld(true);
    return w.t2.group.localToWorld(p);
  }
  tunnel(t: number) {
    const w = this.world;
    // the fan and the screen
    const spin = smoothstep(W.after, W.max + 0.4, t);
    w.fan.rotation.z = -(t - W.after) * 14 * spin * spin;
    w.screen.set(t < W.ran ? 0 : lerp(20, 100, smoothstep(W.ran, W.max + 0.35, t)));
    const { l1, l2, on } = this.lifts(t);
    w.t1.bend(l1);
    const deco = w.t1.group.userData.deco as THREE.Group;
    deco.position.y = Wing.lift(0.7, l1);
    deco.rotation.x = -Math.atan(2 * l1 * 0.7 / w.t1.span);
    w.t2.bend(l2);
    // T2's weld crack: runs across the chord from the trailing edge, from "فجأة"
    const u = 0.52;
    const ch = lerp(2.4, 1.3, u);
    const crackK = smoothstep(W.sudden + 0.1, W.broke - 0.1, t);
    w.t2Crack.visible = crackK > 0.01 && t < W.broke + 0.02;
    w.t2Crack.position.set(-ch / 2 - u * 0.9, w.t2.topAt(u) * 1.1 + Wing.lift(u, l2) + 0.012, u * w.t2.span);
    w.t2Crack.rotation.set(-Math.PI / 2, 0, 0);
    w.t2Crack.scale.set(Math.max(0.001, ch * crackK), 1, 1);
    // the snap: the outer half hinges up and flies off downwind (+z world = -x local)
    const outer = w.t2.meshes[1];
    const s = t - W.broke;
    if (s > 0) {
      outer.position.set(-1.8 * s * s - 0.6 * s, 1.2 * s - 2.5 * s * s + Wing.lift(u, l2) * 0, u * w.t2.span + 0.4 * s);
      outer.rotation.set(-1.4 * s - 0.25, 0.8 * s, 0.6 * s);
      w.debris.visible = s < 1.4;
      for (let i = 0; i < w.debris.count; i++) {
        const h = Math.sin(i * 37.1) * 1000;
        const r1 = h - Math.floor(h);
        const r2 = Math.abs((h * 5.3) % 1);
        const a = r1 * Math.PI * 2;
        const v = 1.5 + r2 * 3;
        const brk = V(0.6 + u * w.t2.span, RIG_Y_T + Wing.lift(u, l2), -0.3);
        this.m4.compose(
          brk.add(V(Math.cos(a) * v * s * 0.6, Math.sin(a) * v * s * 0.6 + 2 * s - 4.9 * s * s, v * s * 0.8 + 1.5 * s)),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(s * 9 + i, s * 7, i)),
          V(1, 1, 1),
        );
        w.debris.setMatrixAt(i, this.m4);
      }
      w.debris.instanceMatrix.needsUpdate = true;
      w.flash.visible = s < 0.2;
      w.flash.position.set(0.6 + u * w.t2.span, RIG_Y_T + Wing.lift(u, l2), 0);
      w.flash.scale.setScalar(1 + s * 12);
      (w.flash.material as THREE.MeshBasicMaterial).opacity = 1 - s / 0.2;
    } else {
      outer.position.set(0, 0, u * w.t2.span);
      outer.rotation.set(0, 0, 0);
    }
    // wind streaks blowing downwind (+z)
    const st = w.streaks;
    st.visible = on > 0.02 || (t > W.ran && t < W.end);
    const sp = 18 * Math.max(0.2, smoothstep(W.ran, W.max + 0.4, t));
    for (let i = 0; i < st.count; i++) {
      const h = Math.sin(i * 17.31) * 1000;
      const r1 = h - Math.floor(h);
      const r2 = Math.abs((h * 3.3) % 1);
      const r3 = Math.abs((h * 7.7) % 1);
      const z = -16 + (((t * sp + r1 * 30) % 30) + 30) % 30;
      this.m4.compose(V(-7 + r2 * 14, 0.4 + r3 * 7.5, z), new THREE.Quaternion(), V(1, 1, 0.6 + r1));
      st.setMatrixAt(i, this.m4);
    }
    st.instanceMatrix.needsUpdate = true;
    if (t >= W.after - D) {
      // the two in the tunnel, where the shot doesn't place them itself
      if (!this.placed.has('mech')) this.put('mech', T_MECH, { face: 'neutral', turn: 0.3, look: 0.6 });
    }
  }

  /** nobody is ever still: sway, breathing and a blink every 3.2 s, each on his own phase */
  private alive(who: Who, pose: Pose): Pose {
    // the last shot runs its clock back a full film, so its last frame moves like the first (the loop)
    const T0 = this.loopClock ? this.curT - DURATION : this.curT;
    const ph = 1.7 * (Object.keys(this.cast).indexOf(who) + 1);
    const closed = pose.face === 'laugh' || pose.face === 'sleepy' || pose.face === 'blow';
    return {
      ...pose,
      tilt: (pose.tilt ?? 0) + 0.05 * Math.sin(T0 * 1.6 + ph) + 0.02 * Math.sin(T0 * 3.3 + 2 * ph),
      lean: (pose.lean ?? 0) + 0.02 * Math.sin(T0 * 1.05 + 3 * ph),
      bob: (pose.bob ?? 0) + 2.5 * Math.sin(T0 * 2.3 + ph),
      blink: pose.blink || (!closed && ((T0 + ph * 0.61) % 3.2 + 3.2) % 3.2 < 0.09),
    };
  }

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

  private renderShot(shot: Shot, t: number, weight: number) {
    this.curT = t;
    this.placed.clear();
    this.resetProps();
    const cam = handheld(shot.cam(t), t, shot.hand ?? 1);
    this.aim(this.core.camera, cam);
    shot.act?.(t, this);
    for (const k of Object.keys(this.cast) as Who[]) if (!this.placed.has(k)) this.cast[k].hide();
    this.setLook(shot.look, cam);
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

  frame(t: number, _fps: number, _quality: number) {
    const shots = this.shotsAt(t);
    const two = shots.length === 2;
    this.core.begin();
    shots.forEach(([shot, w], li) => {
      this.core.setLayer(two ? li : 0);
      this.renderShot(shot, t, two ? 1 : w);
    });
    this.core.setLayer(0);
    const gradeOf = (s: Shot): Grade => {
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
const RIG_Y_T = 1.75;
void clamp01;
void easeOutBack;
void TUN;
void blendObj;
export const SHOT_LIST = shots;
