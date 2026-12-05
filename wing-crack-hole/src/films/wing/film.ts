// "Why Mechanics Drill Holes in Cracked Wings" (Egyptian Arabic, 63.11 s, synced to voice.wav & words.json).
// Follows channel-shorts-style rules:
// - Frame 1 is the bizarre act itself (3 shots in first 3 s, camera moving from frame 1)
// - Literal visuals, macro inserts on numbers/props, push-in on escalation, ECU on reactions, red face + steam puffs
// - Visual callback & seamless loop on the final shot
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Sky } from '../../engine/sky';
import { easeInOutCubic, easeInOutSine, easeOutBack, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import {
  buildWorld,
  CHIEF_MARK,
  CHIP_POS,
  CREW1_MARK,
  CREW2_MARK,
  GAUGE_POS,
  MECH_MARK,
  PLATE_POS,
  TUNNEL_CHIEF,
  TUNNEL_DRILLED,
  TUNNEL_MECH,
  TUNNEL_ORIGIN,
  TUNNEL_WELDED,
  WING_A_POS,
  WING_B_POS,
  World,
} from './world';
import { EnvKind, EXPLAIN, HANGAR, Look, skyLight, TRIM, TUNNEL } from './looks';
import words from './words.json';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const D = 8 / 30; // dissolve length: 8 frames (only used for place/time jumps)

export interface Cam {
  pos: THREE.Vector3;
  tgt: THREE.Vector3;
  fov?: number;
  roll?: number;
}

export interface Shot {
  id: string;
  a: number;
  b: number;
  dissolve?: boolean;
  look: Look;
  cam: (t: number) => Cam;
  act?: (t: number, f: Film) => void;
  blur?: number;
  shutter?: number;
  shutterMax?: number;
  grade?: (t: number) => Partial<Grade>;
  aperture?: number;
  hand?: number;
  focus?: (t: number) => number;
}

function move(t: number, a: number, b: number, p0: THREE.Vector3, p1: THREE.Vector3, ease = easeInOutCubic) {
  return p0.clone().lerp(p1, ease(remap(t, a, b)));
}

function handheld(c: Cam, t: number, k = 1): Cam {
  const d = c.pos.distanceTo(c.tgt);
  const a = 0.0055 * k;
  const yaw = (noise1(t * 2.4, 21) + 0.6 * noise1(t * 5.5, 22)) * a;
  const pitch = (noise1(t * 2.2, 23) + 0.6 * noise1(t * 4.7, 24)) * a * 0.8;
  const fw = c.tgt.clone().sub(c.pos).normalize();
  const r = fw.clone().cross(V(0, 1, 0)).normalize();
  const u = r.clone().cross(fw).normalize();
  return {
    ...c,
    tgt: c.tgt.clone().addScaledVector(r, yaw * d).addScaledVector(u, pitch * d),
    roll: (c.roll ?? 0) + noise1(t * 1.2, 25) * 0.0045 * k,
  };
}

// ---------------------------------------------------------------- Word-driven timings (never hardcoded raw seconds)
const WORDS = words as Word[];
export function at(w: string, n = 0): number {
  const hit = WORDS.filter((x) => x.w === w)[n];
  if (!hit) throw new Error(`wing: "${w}" (#${n}) not found in words.json`);
  return hit.s;
}

export const W = {
  open: 0,
  drill: at('فمسك'),
  hole1: at('وخرم'),
  stakes: at('الجناح', 1),
  forty: at('أربعين'),
  license: at('وإلا'),
  chiefLaugh: at('رئيس'),
  million: at('إنت'),
  mechSilent: at('الميكانيكي'),
  coldFace: at('وشه'),
  twoHoles: at('كل'),
  crewLaugh: at('والعمال'),
  shove: at('رئيس', 1),
  weld: at('ولحم'),
  smirk: at('وبص'),
  tunnelStart: at('بعدها'),
  wingsBend: at('الجناحين'),
  chiefWait: at('والرئيس'),
  suddenly: at('فجأة'),
  weldedWing: at('الجناح', 3),
  snapped: at('هو'),
  redFace: at('وش'),
  idea: at('الفكرة'),
  chipRip: at('شدّة'),
  roundHole: at('لكن'),
  spreadForce: at('بيموّت'),
  proveRight: at('عشان'),
  loopEnd: 63.11,
};

export const DURATION = W.loopEnd;

function mouth(t: number) {
  for (const x of WORDS) {
    if (t < x.s - 0.03 || t >= x.e) continue;
    const k = Math.floor((t - x.s + 0.03) * 14);
    const h = Math.abs(Math.sin(k * 12.9898 + x.s * 78.233) * 43758.5453) % 1;
    return k === 0 ? 2 : h < 0.4 ? 3 : h < 0.65 ? 2 : h < 0.85 ? 4 : 1;
  }
  return 1;
}

const MECH_HEAD = MECH_MARK.clone().add(V(0, 1.24, 0));
const CHIEF_HEAD = CHIEF_MARK.clone().add(V(0, 1.32, 0));
const T_CHIEF_HEAD = TUNNEL_CHIEF.clone().add(V(0, 1.32, 0));

function buildShots(): Shot[] {
  return [
    // ======================== HOOK (0–4.9s, 3 fast moving shots) ========================
    {
      id: 'S01 macro_insert: crack on jet wing',
      a: W.open,
      b: W.drill,
      look: HANGAR,
      hand: 0.7,
      cam: (t) => ({
        pos: move(t, W.open, W.drill, WING_A_POS.clone().add(V(-0.3, 1.35, 1.8)), WING_A_POS.clone().add(V(0.1, 0.92, 1.15)), easeOutCubic),
        tgt: WING_A_POS.clone().add(V(0.15, 0.12, 0.05)),
        fov: 42,
      }),
      act: (t, f) => {
        f.setProps(0, 0, 0, false);
        f.put('mechanic', MECH_MARK, { face: 'determined', arms: 'point', turn: 0.25 });
      },
    },
    {
      id: 'S02 dolly_push_in: grabs power drill',
      a: W.drill,
      b: W.hole1,
      look: HANGAR,
      hand: 0.9,
      cam: (t) => ({
        pos: move(t, W.drill, W.hole1, WING_A_POS.clone().add(V(-1.1, 1.0, 2.3)), WING_A_POS.clone().add(V(-0.4, 0.85, 1.65))),
        tgt: WING_A_POS.clone().add(V(0.45, 0.35, 0.08)),
        fov: 46,
      }),
      act: (t, f) => {
        f.setProps(0, 0, 0, true, remap(t, W.drill, W.hole1));
        f.put('mechanic', MECH_MARK.clone().add(V(0.5, 0, -0.4)), { face: 'determined', arms: 'hammer', phase: remap(t, W.drill, W.hole1), turn: 0.35 });
      },
    },
    {
      id: 'S03 macro_insert: drills round hole right through wing',
      a: W.hole1,
      b: W.stakes,
      look: HANGAR,
      hand: 1.2,
      cam: (t) => ({
        pos: move(t, W.hole1, W.stakes, WING_A_POS.clone().add(V(0.62, 1.15, 1.35)), WING_A_POS.clone().add(V(0.62, 0.88, 0.95))),
        tgt: WING_A_POS.clone().add(V(0.62, 0.14, 0.08)),
        fov: 38,
      }),
      act: (t, f) => {
        const k = easeOutBack(remap(t, W.hole1, W.hole1 + 0.6));
        f.setProps(k, 0, 0, true, 1);
        f.put('mechanic', MECH_MARK.clone().add(V(0.5, 0, -0.4)), { face: 'neutral', arms: 'hammer', phase: 0.8, shake: (1 - k) * 4, turn: 0.3 });
      },
    },

    // ======================== STAKES & ANCHOR NUMBER (5.0–11.7s) ========================
    {
      id: 'S04 wide_establish: hangar & 40,000 LBS pressure board',
      a: W.stakes,
      b: W.forty,
      look: HANGAR,
      hand: 0.5,
      cam: (t) => ({
        pos: move(t, W.stakes, W.forty, V(-2.2, 2.2, 5.8), V(-2.8, 2.35, 3.6)),
        tgt: move(t, W.stakes, W.forty, V(-1.2, 1.6, -0.8), GAUGE_POS),
        fov: 48,
      }),
      act: (_t, f) => {
        f.setProps(1, 0, 0, false);
        f.put('mechanic', MECH_MARK, { face: 'neutral', arms: 'hips', turn: 0.2 });
        f.put('chief', CHIEF_MARK, { face: 'worried', arms: 'hips', turn: -0.3 });
      },
    },
    {
      id: 'S05 macro_insert: 40,000 LBS number',
      a: W.forty,
      b: W.license,
      look: HANGAR,
      hand: 0.6,
      cam: (t) => ({
        pos: move(t, W.forty, W.license, GAUGE_POS.clone().add(V(0.2, 0.05, 2.6)), GAUGE_POS.clone().add(V(0, 0, 1.95))),
        tgt: GAUGE_POS,
        fov: 42,
      }),
      act: (_t, f) => {
        f.setProps(1, 0, 0, false);
      },
    },
    {
      id: 'S06 dolly_push_in: airline license at stake',
      a: W.license,
      b: W.chiefLaugh,
      look: HANGAR,
      hand: 0.8,
      cam: (t) => ({
        pos: move(t, W.license, W.chiefLaugh, V(-0.4, 1.8, 5.2), V(-0.1, 1.65, 3.9)),
        tgt: WING_A_POS.clone().add(V(0.4, 0.2, 0)),
        fov: 46,
      }),
      act: (_t, f) => {
        f.setProps(1, 0, 0, false);
        f.put('mechanic', MECH_MARK, { face: 'determined', arms: 'down', turn: 0.2 });
        f.put('chief', CHIEF_MARK, { face: 'angry', arms: 'hips', turn: -0.35 });
      },
    },

    // ======================== MOCKER VS CALM UNDERDOG (11.7–21.0s) ========================
    {
      id: 'S07 ecu_face: chief laughs sarcastically',
      a: W.chiefLaugh,
      b: W.million,
      look: HANGAR,
      aperture: 3.5,
      shutterMax: 0.25,
      cam: (t) => ({
        pos: move(t, W.chiefLaugh, W.million, CHIEF_HEAD.clone().add(V(0.6, 0.05, 1.7)), CHIEF_HEAD.clone().add(V(0.4, 0.02, 1.35))),
        tgt: CHIEF_HEAD.clone().add(V(0, -0.08, 0)),
        fov: 38,
      }),
      act: (t, f) => {
        f.setProps(1, 0, 0, false);
        f.put('chief', CHIEF_MARK, { face: 'laugh', arms: 'belly', turn: -0.25, bob: Math.sin(t * 14) * 5 });
        f.put('mechanic', MECH_MARK, { face: 'neutral', arms: 'down', turn: 0.3 });
      },
    },
    {
      id: 'S08 ots: chief yells million-dollar jet line',
      a: W.million,
      b: W.mechSilent,
      look: HANGAR,
      hand: 1.0,
      cam: (t) => ({
        pos: move(t, W.million, W.mechSilent, V(-1.6, 1.55, 2.8), V(-1.1, 1.5, 2.4)),
        tgt: CHIEF_HEAD.clone().add(V(-0.2, -0.1, 0)),
        fov: 44,
      }),
      act: (t, f) => {
        f.setProps(1, 0, 0, false);
        f.put('chief', CHIEF_MARK, { face: 'smug', arms: 'point', turn: -0.45, talk: mouth(t) });
        f.put('mechanic', MECH_MARK, { face: 'neutral', arms: 'down', turn: 0.4 });
      },
    },
    {
      id: 'S09 ecu_face: quiet mechanic says nothing',
      a: W.mechSilent,
      b: W.coldFace,
      look: HANGAR,
      aperture: 4.0,
      shutterMax: 0.25,
      cam: (t) => ({
        pos: move(t, W.mechSilent, W.coldFace, MECH_HEAD.clone().add(V(-0.4, 0.04, 1.55)), MECH_HEAD.clone().add(V(-0.25, 0.02, 1.22))),
        tgt: MECH_HEAD.clone().add(V(0, -0.06, 0)),
        fov: 38,
      }),
      act: (_t, f) => {
        f.setProps(1, 0, 0, false);
        f.put('mechanic', MECH_MARK, { face: 'neutral', arms: 'down', turn: 0.15 });
      },
    },
    {
      id: 'S10 dolly_push_in: cold face, keeps working',
      a: W.coldFace,
      b: W.twoHoles,
      look: HANGAR,
      hand: 0.6,
      cam: (t) => ({
        pos: move(t, W.coldFace, W.twoHoles, MECH_HEAD.clone().add(V(0.5, 0.1, 1.7)), MECH_HEAD.clone().add(V(0.25, 0.05, 1.25))),
        tgt: MECH_HEAD.clone().add(V(0, -0.1, 0)),
        fov: 40,
      }),
      act: (_t, f) => {
        f.setProps(1, 0, 0, false);
        f.put('mechanic', MECH_MARK, { face: 'determined', arms: 'hammer', phase: 0.4, turn: 0.2 });
      },
    },

    // ======================== RULE-OF-THREE ESCALATION (21.0–40.5s) ========================
    {
      id: 'S11 macro_insert: drills two more holes',
      a: W.twoHoles,
      b: W.crewLaugh,
      look: HANGAR,
      hand: 1.1,
      cam: (t) => ({
        pos: move(t, W.twoHoles, W.crewLaugh, WING_A_POS.clone().add(V(-0.2, 1.25, 1.7)), WING_A_POS.clone().add(V(0.5, 1.1, 1.45))),
        tgt: WING_A_POS.clone().add(V(0.25, 0.12, -0.1)),
        fov: 40,
      }),
      act: (t, f) => {
        const k2 = easeOutBack(remap(t, W.twoHoles + 0.35, W.twoHoles + 0.85));
        const k3 = easeOutBack(remap(t, W.twoHoles + 1.0, W.twoHoles + 1.5));
        f.setProps(1, k2, k3, true, 1);
        f.put('mechanic', MECH_MARK.clone().add(V(0.4, 0, -0.45)), { face: 'determined', arms: 'hammer', phase: (t * 3) % 1, turn: 0.2 });
      },
    },
    {
      id: 'S12 wide_establish: crew bursts out laughing',
      a: W.crewLaugh,
      b: W.shove,
      look: HANGAR,
      hand: 1.0,
      cam: (t) => ({
        pos: move(t, W.crewLaugh, W.shove, V(0.5, 1.65, 5.2), V(0.9, 1.55, 4.4)),
        tgt: V(1.6, 1.25, 1.5),
        fov: 48,
      }),
      act: (t, f) => {
        f.setProps(1, 1, 1, false);
        f.put('chief', CHIEF_MARK, { face: 'laugh', arms: 'belly', turn: -0.2, bob: Math.sin(t * 15) * 6 });
        f.put('crew1', CREW1_MARK, { face: 'laugh', arms: 'point', turn: -0.45, bob: Math.sin(t * 14 + 1) * 5 });
        f.put('crew2', CREW2_MARK, { face: 'laugh', arms: 'belly', turn: 0.45, bob: Math.sin(t * 13 + 2) * 5 });
      },
    },
    {
      id: 'S13 dolly_push_in: chief shoves mechanic aside',
      a: W.shove,
      b: W.weld,
      look: HANGAR,
      hand: 1.3,
      cam: (t) => ({
        pos: move(t, W.shove, W.weld, V(-0.2, 1.55, 3.8), V(0.3, 1.48, 3.1)),
        tgt: V(-0.1, 1.1, 1.2),
        fov: 46,
      }),
      act: (t, f) => {
        const k = easeOutCubic(remap(t, W.shove, W.weld));
        f.setProps(1, 1, 1, false);
        f.put('chief', CHIEF_MARK.clone().lerp(MECH_MARK.clone().add(V(0.9, 0, 0)), k), { face: 'angry', arms: 'point', turn: -0.5, walk: t * 2 });
        f.put('mechanic', MECH_MARK.clone().add(V(-k * 1.1, 0, 0.2 * k)), { face: 'neutral', arms: 'down', lean: -0.12 * k, turn: 0.35 });
      },
    },
    {
      id: 'S14 macro_insert: chief welds second wing smooth as mirror',
      a: W.weld,
      b: W.smirk,
      look: HANGAR,
      hand: 0.9,
      cam: (t) => ({
        pos: move(t, W.weld, W.smirk, WING_B_POS.clone().add(V(-0.6, 1.2, 2.2)), WING_B_POS.clone().add(V(0.4, 0.95, 1.55))),
        tgt: WING_B_POS.clone().add(V(0.1, 0.15, 0)),
        fov: 42,
      }),
      act: (t, f) => {
        f.setProps(1, 1, 1, false, 0, true, t);
        f.put('chief', WING_B_POS.clone().add(V(0, -1.35, 1.35)), { face: 'determined', arms: 'hammer', phase: (t * 4) % 1, turn: -0.1 });
      },
    },
    {
      id: 'S15 ecu_face: chief smirks at crew with confidence',
      a: W.smirk,
      b: W.tunnelStart,
      look: HANGAR,
      aperture: 3.5,
      shutterMax: 0.25,
      cam: (t) => ({
        pos: move(t, W.smirk, W.tunnelStart, WING_B_POS.clone().add(V(-0.6, 0.05, 2.9)), WING_B_POS.clone().add(V(-0.35, 0.02, 2.55))),
        tgt: WING_B_POS.clone().add(V(0, -0.05, 1.35)),
        fov: 38,
      }),
      act: (_t, f) => {
        f.setProps(1, 1, 1, false);
        f.put('chief', WING_B_POS.clone().add(V(0, -1.35, 1.35)), { face: 'smirk', arms: 'hips', turn: -0.3 });
      },
    },
    {
      id: 'S16 wide_establish (dissolve): wind tunnel roars to full power',
      a: W.tunnelStart,
      b: W.wingsBend,
      look: TUNNEL,
      dissolve: true,
      hand: 1.0,
      cam: (t) => ({
        pos: move(t, W.tunnelStart, W.wingsBend, TUNNEL_ORIGIN.clone().add(V(0, 2.6, 7.6)), TUNNEL_ORIGIN.clone().add(V(0, 2.2, 5.4))),
        tgt: TUNNEL_ORIGIN.clone().add(V(0, 2.2, -2.0)),
        fov: 52,
      }),
      act: (t, f) => {
        f.setTunnel(t, remap(t, W.tunnelStart, W.wingsBend) * 0.5, 0);
        f.put('chief', TUNNEL_CHIEF, { face: 'smug', arms: 'cross', turn: 0.1 });
        f.put('mechanic', TUNNEL_MECH, { face: 'neutral', arms: 'down', turn: 0.25 });
      },
    },
    {
      id: 'S17 crane_up: both wings bend hard upward',
      a: W.wingsBend,
      b: W.chiefWait,
      look: TUNNEL,
      hand: 1.3,
      cam: (t) => ({
        pos: move(t, W.wingsBend, W.chiefWait, TUNNEL_ORIGIN.clone().add(V(0.2, 1.4, 4.8)), TUNNEL_ORIGIN.clone().add(V(0.2, 3.1, 4.2))),
        tgt: TUNNEL_ORIGIN.clone().add(V(0.1, 1.9, -0.6)),
        fov: 48,
      }),
      act: (t, f) => {
        f.setTunnel(t, 0.5 + remap(t, W.wingsBend, W.chiefWait) * 0.5, 0);
      },
    },
    {
      id: 'S18 dolly_push_in: chief crosses arms waiting for drilled wing to shatter',
      a: W.chiefWait,
      b: W.suddenly,
      look: TUNNEL,
      aperture: 3.0,
      hand: 0.9,
      cam: (t) => ({
        pos: move(t, W.chiefWait, W.suddenly, T_CHIEF_HEAD.clone().add(V(0.8, 0.08, 2.2)), T_CHIEF_HEAD.clone().add(V(0.35, 0.04, 1.45))),
        tgt: T_CHIEF_HEAD.clone().add(V(0, -0.1, 0)),
        fov: 40,
      }),
      act: (t, f) => {
        f.setTunnel(t, 1.0, 0);
        f.put('chief', TUNNEL_CHIEF, { face: 'smug', arms: 'cross', turn: -0.2 });
        f.put('mechanic', TUNNEL_MECH, { face: 'determined', arms: 'down', turn: 0.2 });
      },
    },

    // ======================== THE TWIST & EXPLAINER (40.7–59.8s) ========================
    {
      id: 'S19 macro_insert: SUDDENLY!',
      a: W.suddenly,
      b: W.weldedWing,
      look: TUNNEL,
      hand: 1.6,
      cam: (t) => ({
        pos: move(t, W.suddenly, W.weldedWing, TUNNEL_WELDED.clone().add(V(0.5, 0.9, 2.2)), TUNNEL_WELDED.clone().add(V(0.7, 0.75, 1.6))),
        tgt: TUNNEL_WELDED.clone().add(V(0.9, 0.35, 0)),
        fov: 38,
      }),
      act: (t, f) => {
        f.setTunnel(t, 1.05, 0);
      },
    },
    {
      id: 'S20 dolly_push_in: HIS welded wing...',
      a: W.weldedWing,
      b: W.snapped,
      look: TUNNEL,
      hand: 1.4,
      cam: (t) => ({
        pos: move(t, W.weldedWing, W.snapped, TUNNEL_WELDED.clone().add(V(0.8, 0.95, 2.4)), TUNNEL_WELDED.clone().add(V(1.0, 0.8, 1.8))),
        tgt: TUNNEL_WELDED.clone().add(V(1.0, 0.4, 0)),
        fov: 42,
      }),
      act: (t, f) => {
        f.setTunnel(t, 1.15, 0);
      },
    },
    {
      id: 'S21 crane_down: SNAPS CLEAN IN HALF!',
      a: W.snapped,
      b: W.redFace,
      look: TUNNEL,
      hand: 2.0,
      blur: 4,
      cam: (t) => ({
        pos: move(t, W.snapped, W.redFace, TUNNEL_WELDED.clone().add(V(1.0, 1.4, 2.8)), TUNNEL_WELDED.clone().add(V(1.4, 0.6, 2.5))),
        tgt: TUNNEL_WELDED.clone().add(V(1.1, 0.2, 0)),
        fov: 46,
      }),
      act: (t, f) => {
        const snapK = easeOutCubic(remap(t, W.snapped, W.snapped + 0.65));
        f.setTunnel(t, 1.0, snapK);
      },
    },
    {
      id: 'S22 ecu_face: chief face turns RED + steam puffs!',
      a: W.redFace,
      b: W.idea,
      look: TUNNEL,
      aperture: 4.0,
      shutterMax: 0.25,
      hand: 1.5,
      grade: (t) => ({ warm: 0.16 * smoothstep(W.redFace, W.redFace + 0.4, t), sat: 1.25 }),
      cam: (t) => ({
        pos: move(t, W.redFace, W.idea, T_CHIEF_HEAD.clone().add(V(0.15, 0.04, 1.5)), T_CHIEF_HEAD.clone().add(V(0, 0.02, 1.18))),
        tgt: T_CHIEF_HEAD.clone().add(V(0, -0.05, 0)),
        fov: 38,
      }),
      act: (t, f) => {
        const steamK = remap(t, W.redFace + 0.35, W.idea);
        f.setTunnel(t, 0.3, 1.0, true, steamK);
        f.put('chief', TUNNEL_CHIEF, { face: 'shock', arms: 'flail', shake: 5, emanata: 0.9, turn: 0 });
        f.setActorTint('chief', [1.35, 0.52, 0.48]); // cartoon red angry/shocked face!
      },
    },
    {
      id: 'S23 macro_insert (dissolve): chip bag sharp notch analogy',
      a: W.idea,
      b: W.chipRip,
      look: EXPLAIN,
      dissolve: true,
      hand: 0.5,
      cam: (t) => ({
        pos: move(t, W.idea, W.chipRip, CHIP_POS.clone().add(V(0, 0.25, 4.4)), CHIP_POS.clone().add(V(0, 0.35, 3.1))),
        tgt: CHIP_POS.clone().add(V(0, 0.2, 0)),
        fov: 44,
      }),
      act: (_t, f) => {
        f.setExplain(0, 0);
      },
    },
    {
      id: 'S24 macro_insert: one pull rips chip bag straight across',
      a: W.chipRip,
      b: W.roundHole,
      look: EXPLAIN,
      hand: 1.2,
      cam: (t) => ({
        pos: move(t, W.chipRip, W.roundHole, CHIP_POS.clone().add(V(0, 0.2, 3.2)), CHIP_POS.clone().add(V(0, 0.1, 3.9))),
        tgt: CHIP_POS,
        fov: 46,
      }),
      act: (t, f) => {
        const ripK = easeOutCubic(remap(t, W.chipRip, W.chipRip + 0.95));
        f.setExplain(ripK, 0);
      },
    },
    {
      id: 'S25 macro_insert: smooth round hole kills sharp edge',
      a: W.roundHole,
      b: W.spreadForce,
      look: EXPLAIN,
      hand: 0.5,
      cam: (t) => ({
        pos: move(t, W.roundHole, W.spreadForce, PLATE_POS.clone().add(V(0, 0, 3.8)), PLATE_POS.clone().add(V(0, 0, 2.7))),
        tgt: PLATE_POS,
        fov: 42,
      }),
      act: (t, f) => {
        f.setExplain(0, remap(t, W.roundHole, W.spreadForce));
      },
    },
    {
      id: 'S26 dolly_push_in: force spreads evenly around circle',
      a: W.spreadForce,
      b: W.proveRight,
      look: EXPLAIN,
      hand: 0.6,
      cam: (t) => ({
        pos: move(t, W.spreadForce, W.proveRight, PLATE_POS.clone().add(V(-0.3, 0.15, 2.8)), PLATE_POS.clone().add(V(0.25, -0.05, 2.35))),
        tgt: PLATE_POS,
        fov: 40,
      }),
      act: (t, f) => {
        f.setExplain(0, 1 + (t - W.spreadForce) * 1.4);
      },
    },

    // ======================== PAYOFF & SEAMLESS LOOP CALLBACK (59.9–63.11s) ========================
    {
      id: 'S27 callback (dissolve): mechanic smirk + wing loop back to frame 1',
      a: W.proveRight,
      b: W.loopEnd,
      look: HANGAR,
      dissolve: true,
      hand: 0.5,
      cam: (t) => ({
        // Pulls smoothly toward frame 1's exact wing framing so the Short loops seamlessly!
        pos: move(t, W.proveRight, W.loopEnd, V(-1.4, 1.55, 3.3), WING_A_POS.clone().add(V(-0.3, 1.35, 1.8)), easeInOutSine),
        tgt: move(t, W.proveRight, W.loopEnd, MECH_HEAD.clone().add(V(0.3, -0.1, -0.2)), WING_A_POS.clone().add(V(0.15, 0.12, 0.05)), easeInOutSine),
        fov: lerp(44, 42, remap(t, W.proveRight, W.loopEnd)),
      }),
      act: (_t, f) => {
        f.setProps(1, 0, 0, true, 0);
        f.put('mechanic', MECH_MARK, { face: 'smirk', arms: 'hips', turn: 0.1 });
        f.put('chief', CHIEF_MARK.clone().add(V(0.8, 0, -0.3)), { face: 'worried', arms: 'down', soot: 0.45, turn: -0.35 });
      },
    },
  ];
}

// ---------------------------------------------------------------- Film engine class
type Who = 'mechanic' | 'chief' | 'crew1' | 'crew2';

export class Film {
  core: Core;
  scene = new THREE.Scene();
  world: World;
  sky = new Sky();
  cast: Record<Who, Actor>;
  hemi = new THREE.HemisphereLight();
  key = new THREE.DirectionalLight('#ffffff', 1);
  fog = new THREE.FogExp2('#000000', 0.005);
  env: Record<EnvKind, THREE.Texture>;
  readonly shots: Shot[];
  private placed = new Set<Who>();
  private customTints = new Map<Who, [number, number, number]>();
  private redraw = true;
  private curT = 0;

  static create(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    return new Film(canvas, o);
  }

  private constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    this.core = new Core(canvas, o);
    this.shots = buildShots();
    this.env = skyLight(this.core.renderer);
    const s = this.scene;
    s.fog = this.fog;
    s.add(this.hemi, this.key, this.key.target, this.sky.mesh);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0003;
    this.key.shadow.normalBias = 0.025;
    this.key.shadow.camera.near = 1;
    this.key.shadow.camera.far = 120;
    this.world = buildWorld(s);

    // Original cast designs (matches channel-shorts-style: big round white heads, stick arms/legs, distinct vests/hats)
    this.cast = {
      mechanic: new Actor({
        body: '#2d6fa3',
        shirt: '#f6f8fa',
        hat: 'flatcap',
        hatColor: '#22364d',
        hair: '#3b2b20',
        height: 1.5,
        seed: 101,
      }),
      chief: new Actor({
        body: '#d94e34',
        shirt: '#fff7e8',
        hat: 'cap',
        hatColor: '#f2c230',
        hair: '#4a3525',
        mustache: true,
        belly: 0.35,
        waistcoat: true,
        height: 1.58,
        seed: 202,
      }),
      crew1: new Actor({
        body: '#3a8f5c',
        shirt: '#f4f4f0',
        hat: 'beanie',
        hatColor: '#2d5c40',
        hair: '#2b2018',
        blush: true,
        height: 1.48,
        seed: 303,
      }),
      crew2: new Actor({
        body: '#d99a26',
        shirt: '#f6f4ec',
        hat: 'cap',
        hatColor: '#365880',
        hair: '#5a3a22',
        height: 1.46,
        seed: 404,
      }),
    };
    for (const a of Object.values(this.cast)) {
      s.add(a.mesh, a.blob);
      a.hide();
    }
    this.core.collect(s);
  }

  setProps(h1: number, h2: number, h3: number, showDrill: boolean, drillK = 0, welding = false, t = 0) {
    const w = this.world;
    w.hole1.scale.setScalar(Math.max(0.001, h1));
    w.hole2.scale.setScalar(Math.max(0.001, h2));
    w.hole3.scale.setScalar(Math.max(0.001, h3));
    w.drill.visible = showDrill;
    w.drill.position.y = WING_A_POS.y + lerp(0.75, 0.3, drillK);
    w.weldGlow.visible = welding;
    w.weldGlow.scale.setScalar(0.7 + 0.5 * Math.abs(Math.sin(t * 28)));
    w.weldLight.intensity = welding ? 8 + 5 * Math.sin(t * 32) : 0;
  }

  setTunnel(t: number, bend: number, snapK: number, showSteam = false, steamK = 0) {
    const w = this.world;
    w.fan.rotation.z = -t * 14;
    for (let i = 0; i < w.windLines.length; i++) {
      w.windLines[i].position.z = -5 + ((t * 12 + i * 1.1) % 10);
    }
    w.drilledWingRoot.rotation.z = -bend * 0.22; // bends upward & stays intact
    w.weldedWingRoot.rotation.z = bend * 0.24 * (1 - snapK * 0.6);
    // Welded tip snaps violently off and tumbles away!
    w.weldedWingTip.position.set(1.1 + snapK * 2.2, snapK * 1.3 - snapK * snapK * 2.1, snapK * 1.4);
    w.weldedWingTip.rotation.set(snapK * 1.2, snapK * 0.9, -snapK * 1.8);
    w.tunnelBeacon.emissiveIntensity = 1.2 + 1.5 * Math.abs(Math.sin(t * 8));

    w.steamL.visible = showSteam;
    w.steamR.visible = showSteam;
    if (showSteam) {
      const s = 0.4 + 0.9 * easeOutCubic(steamK);
      w.steamL.scale.setScalar(s);
      w.steamR.scale.setScalar(s);
      w.steamL.position.y = 1.48 + steamK * 0.35;
      w.steamR.position.y = 1.48 + steamK * 0.35;
    }
  }

  setExplain(ripK: number, pulse: number) {
    const w = this.world;
    w.chipLeft.position.x = -ripK * 0.72;
    w.chipLeft.rotation.z = ripK * 0.28;
    w.chipRight.position.x = ripK * 0.72;
    w.chipRight.rotation.z = -ripK * 0.28;
    const ringS = 0.65 + 0.45 * (pulse % 1);
    w.stressRing.scale.setScalar(ringS);
  }

  setActorTint(who: Who, rgb: [number, number, number]) {
    this.customTints.set(who, rgb);
  }

  put(who: Who, p: THREE.Vector3, pose: Pose, flip = false) {
    const a = this.cast[who];
    a.place(p.x, p.y, p.z, this.core.camera, flip);
    if (this.redraw) a.draw(this.alive(who, pose));
    this.placed.add(who);
  }

  private alive(who: Who, pose: Pose): Pose {
    const T = this.curT;
    const ph = 1.7 * (Object.keys(this.cast).indexOf(who) + 1);
    const closed = pose.face === 'laugh' || pose.face === 'sleepy' || pose.face === 'blow';
    return {
      ...pose,
      tilt: (pose.tilt ?? 0) + 0.045 * Math.sin(T * 1.7 + ph),
      lean: (pose.lean ?? 0) + 0.018 * Math.sin(T * 1.1 + 2 * ph),
      bob: (pose.bob ?? 0) + 2.2 * Math.sin(T * 2.4 + ph),
      blink: pose.blink || (!closed && (T + ph * 0.61) % 3.1 < 0.09),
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
    this.key.position.set(cx, 0, cz).addScaledVector(look.keyDir, 55);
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

    for (const [name, a] of Object.entries(this.cast) as [Who, Actor][]) {
      const rgb = this.customTints.get(name) ?? look.tint;
      (a.colorMat.uniforms.uTint.value as THREE.Color).setRGB(...rgb);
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
    const cam = handheld(shot.cam(t), t, shot.hand ?? 1);
    this.aim(this.core.camera, cam);
    this.placed.clear();
    this.customTints.clear();
    this.curT = t;
    shot.act?.(t, this);
    for (const k of Object.keys(this.cast) as Who[]) if (!this.placed.has(k)) this.cast[k].hide();
    this.sky.mat.uniforms.uTime.value = t;
    this.setLook(shot.look, cam);
    this.scene.updateMatrixWorld();
    this.core.view(this.scene, weight, {
      clear: new THREE.Color(shot.look.clear),
      ink: shot.look.ink,
      inkFar: 60,
      bloom: shot.look.bloom,
      bloomThreshold: shot.look.bloomThreshold,
      focus: shot.focus ? shot.focus(t) : cam.pos.distanceTo(cam.tgt),
      aperture: shot.aperture ?? 0,
    });
  }

  frame(t: number, fps: number, quality: number) {
    const shots = this.shotsAt(t);
    const two = shots.length === 2;
    this.core.begin();
    shots.forEach(([shot, w], li) => {
      this.core.setLayer(two ? li : 0);
      const n = quality > 0 ? shot.blur ?? 2 : 1;
      const shutter = Math.min(shot.shutterMax ?? 1, shot.shutter ?? 0.22) / fps;
      for (let s = 0; s < n; s++) {
        this.redraw = s === 0;
        this.renderShot(shot, n > 1 ? t + ((s + 0.5) / n - 0.5) * shutter : t, (two ? 1 : w) / n);
      }
    });
    this.core.setLayer(0);
    const gradeOf = (s: Shot): Grade => {
      const g: Grade = { ...DEFAULT_GRADE, ...s.look.grade, ...(s.grade ? s.grade(t) : {}) };
      for (const k of ['exposure', 'gamma', 'lift', 'contrast', 'sat'] as const) g[k] = (g[k] ?? 1) * (TRIM[k] ?? 1);
      return g;
    };
    if (two) {
      const [[s0, w0], [s1, w1]] = shots;
      this.core.finish(gradeOf(s0), gradeOf(s1), w1 / Math.max(1e-6, w0 + w1));
    } else {
      this.core.finish(gradeOf(shots[0][0]));
    }
  }

  dispose() {
    this.core.dispose();
  }
}
