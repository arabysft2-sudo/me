// The factory's film: draws any job (src/job.json, the scene DSL in dsl.ts) with the generic library: sets (sets.ts),
// props (props.ts), the round-white-head cast (engine/cast.ts), in-scene signs, number counters, effects and the
// camera vocabulary of the production bible. Deterministic: the same job draws the same frames, every slice.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../engine/core';
import { Actor, Arms, CastSpec, Face, Hat, Pose } from '../engine/cast';
import { Sky } from '../engine/sky';
import { canvasTexture } from '../engine/paint';
import { clamp01, easeInOutCubic, easeInOutSine, easeOutCubic, hash1, lerp, noise1, remap, smoothstep } from '../engine/util';
import { Word } from '../types';
import { CastDef, CharInShot, JobDef, PropInShot, ShotDef } from './dsl';
import { buildProp, fitText, mat, textPlane } from './props';
import { buildSet, SetDef, SLOTS } from './sets';
import { EnvKind, Look, skyLight } from './looks';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const D = 9 / 30; // a dissolve: 9 frames
interface Cam { pos: THREE.Vector3; tgt: THREE.Vector3; fov: number; roll?: number }

const FACES = new Set(['neutral', 'smug', 'determined', 'angry', 'laugh', 'shock', 'worried', 'blow', 'smirk', 'sleepy']);
const ARMS = new Set(['down', 'hips', 'point', 'up', 'cross', 'hammer', 'blow', 'belly', 'flail', 'coin', 'shrug', 'grope', 'fan', 'raise', 'wave', 'flag', 'wheel', 'throw', 'knock']);
const HATS = new Set(['flatcap', 'tophat', 'cap', 'beanie', 'none', 'plume', 'ladyhat', 'fez', 'hair', 'helmet', 'bandage', 'kepi', 'stetson', 'bun']);
const PALETTE = ['#2f6fd8', '#e2403a', '#3fb34f', '#ffb020', '#8a4fd8', '#ff7a1a', '#1fa3a3', '#d84a8a'];
const HATCOL = ['#ff8a1a', '#f4f4f0', '#1f4fb8', '#e8403a', '#7a5a3a', '#2a2a30', '#ffd23a'];

function specOf(c: CastDef | undefined, i: number): CastSpec {
  const hat = (c?.hat && HATS.has(c.hat) ? c.hat : ['cap', 'flatcap', 'beanie', 'helmet', 'hair'][i % 5]) as Hat;
  return {
    body: c?.body ?? PALETTE[i % PALETTE.length],
    shirt: c?.shirt ?? '#ffffff',
    hat,
    hatColor: c?.hat_color ?? HATCOL[i % HATCOL.length],
    hair: c?.hair ?? '#3a2a1e',
    height: clampN(c?.height ?? 1.55, 1.2, 1.8),
    belly: clampN(c?.belly ?? 0, 0, 1),
    mustache: !!c?.mustache,
    glasses: !!c?.glasses,
    blush: !!c?.blush,
    apron: c?.apron,
    scarf: c?.scarf,
    dress: c?.dress,
    seed: 41 + i,
  };
}
function clampN(v: number, a: number, b: number) {
  return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : a;
}

/** what a shot owns: its props, its sign, its counter, built once and shown only while the shot draws */
interface ShotRig {
  shot: ShotDef;
  set: SetDef;
  props: { group: THREE.Group; def: PropInShot; base: THREE.Vector3 }[];
  sign?: { group: THREE.Group; center: THREE.Vector3; size: number };
  counter?: { group: THREE.Group; center: THREE.Vector3 };
  crack?: THREE.Mesh;
  seed: number;
}

export class FactoryFilm {
  core: Core;
  scene = new THREE.Scene();
  sky = new Sky();
  hemi = new THREE.HemisphereLight();
  key = new THREE.DirectionalLight('#ffffff', 1);
  fog = new THREE.FogExp2('#000000', 0.01);
  env: Record<EnvKind, THREE.Texture>;
  sets = new Map<string, SetDef>();
  cast = new Map<string, Actor>();
  castOrder: string[] = [];
  rigs: ShotRig[] = [];
  words: Word[];
  // effects
  puffs: THREE.Mesh[] = [];
  sparks: THREE.InstancedMesh;
  bits: THREE.InstancedMesh; // confetti / money
  rain: THREE.InstancedMesh;
  flash: THREE.Mesh;
  stars: THREE.Mesh[] = [];
  fire: THREE.Group;
  private m4 = new THREE.Matrix4();
  private placed = new Set<string>();
  private curT = 0;

  static create(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }, job: JobDef) {
    return new FactoryFilm(canvas, o, job);
  }

  private constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }, readonly job: JobDef) {
    this.core = new Core(canvas, o);
    this.words = job.words;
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
    // sets, in the order the job uses them
    for (const sh of job.shots) if (!this.sets.has(sh.set)) this.sets.set(sh.set, buildSet(s, sh.set, this.sets.size));
    // the cast: every id the job names
    const ids: string[] = job.cast.map((c) => c.id);
    for (const sh of job.shots) for (const c of sh.characters) if (!ids.includes(c.id)) ids.push(c.id);
    ids.forEach((id, i) => {
      const a = new Actor(specOf(job.cast.find((c) => c.id === id), i));
      this.cast.set(id, a);
      s.add(a.mesh, a.blob);
      a.hide();
    });
    this.castOrder = ids;
    // each shot's own things
    job.shots.forEach((sh, i) => this.rigs.push(this.buildRig(sh, i)));
    // effects
    const puffMat = () => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.85, depthWrite: false });
    for (let i = 0; i < 28; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), puffMat());
      m.layers.set(1);
      m.visible = false;
      this.puffs.push(m);
      s.add(m);
    }
    this.sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.025, 0.025, 0.025), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd23a').multiplyScalar(4), toneMapped: false }), 70);
    this.sparks.layers.set(1);
    this.sparks.visible = false;
    this.sparks.frustumCulled = false;
    this.bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.08, 0.05), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7 }), 160);
    this.bits.layers.set(1);
    this.bits.visible = false;
    this.bits.frustumCulled = false;
    this.rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.01, 0.35, 0.01), new THREE.MeshBasicMaterial({ color: '#cfe6ff', transparent: true, opacity: 0.6 }), 260);
    this.rain.layers.set(1);
    this.rain.visible = false;
    this.rain.frustumCulled = false;
    this.flash = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff4d0').multiplyScalar(3), transparent: true, toneMapped: false, depthWrite: false }));
    this.flash.layers.set(1);
    this.flash.visible = false;
    const starTex = canvasTexture(128, 128, (c) => {
      c.translate(64, 64);
      c.fillStyle = '#ffffff';
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 ? 12 : 60;
        const a = (i / 8) * Math.PI * 2;
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.fill();
    });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.25), new THREE.MeshBasicMaterial({ map: starTex, transparent: true, depthWrite: false, color: new THREE.Color('#fffbe0').multiplyScalar(2.5), toneMapped: false }));
      m.layers.set(1);
      m.visible = false;
      this.stars.push(m);
      s.add(m);
    }
    this.fire = buildProp('fire');
    this.fire.visible = false;
    s.add(this.sparks, this.bits, this.rain, this.flash, this.fire);
    this.core.collect(s);
  }

  // ------------------------------------------------ building a shot's things
  private buildRig(sh: ShotDef, i: number): ShotRig {
    const set = this.sets.get(sh.set)!;
    const O = set.origin;
    const rig: ShotRig = { shot: sh, set, props: [], seed: i * 7.31 + 1 };
    const taken = new Map<string, number>();
    for (const c of sh.characters) taken.set(c.slot, (taken.get(c.slot) ?? 0) + 1);
    sh.props.forEach((p, k) => {
      const g = buildProp(p.type, p.color, p.label);
      const sc = clampN(p.scale ?? 1, 0.3, 3);
      g.scale.setScalar(sc);
      g.userData.size *= sc;
      g.userData.h *= sc;
      g.userData.fy *= sc;
      const slot = SLOTS[p.slot] ?? SLOTS.front;
      const n = p.slot === 'held' ? 0 : taken.get(p.slot) ?? 0;
      taken.set(p.slot, n + 1);
      // something already stands there: step aside, alternating sides
      const side = n === 0 ? 0 : (n % 2 ? 1 : -1) * Math.ceil(n / 2) * (0.55 + g.userData.size);
      const base = O.clone().add(slot).add(V(side, 0, n ? 0.25 : 0));
      g.position.copy(base);
      g.visible = false;
      this.scene.add(g);
      rig.props.push({ group: g, def: p, base });
      void k;
    });
    if (sh.sign && sh.sign.text) {
      const s = sh.sign;
      const kind = s.kind;
      const style =
        kind === 'screen' ? { bg: '#0d2a4a', fg: '#7dffb0', glow: '#2aff8a', border: '#22262e' } :
        kind === 'banner' ? { bg: '#e2403a', fg: '#ffffff', border: '#b02a24' } :
        kind === 'neon' ? { bg: '#1a1030', fg: '#ff6ad5', glow: '#ff3ac8', border: '#2a1a40' } :
        kind === 'tag' ? { bg: '#fff3c0', fg: '#2a1a10', border: '#c8a46a' } :
        kind === 'paper' ? { bg: '#fffaf0', fg: '#222222', border: '#d8cfba' } :
        { bg: '#fff4dc', fg: '#2a1a10', border: '#7a4f28' };
      let w = 2.4, h = 1.0, pos: THREE.Vector3, ry = 0, post = false;
      const lines = s.text.split('\n').length;
      if (lines > 1) h *= 1.3;
      if (s.slot === 'left' || s.slot === 'right') {
        w = 1.4; h = 0.8 * (lines > 1 ? 1.3 : 1);
        const sx = s.slot === 'left' ? -2.3 : 2.3;
        pos = O.clone().add(V(sx, 1.75, -0.7));
        ry = s.slot === 'left' ? 0.35 : -0.35;
        post = true;
      } else if (s.slot === 'front') {
        w = 1.1; h = 0.62;
        pos = O.clone().add(V(-0.95, 1.25, 1.15));
        ry = 0.25;
        post = true;
      } else if (s.slot === 'held') {
        w = 0.75; h = 0.48;
        const who = sh.characters[0];
        const at = who ? (SLOTS[who.slot] ?? SLOTS.center) : SLOTS.center;
        pos = O.clone().add(at).add(V(0.3, 0.95, 0.3));
      } else {
        pos = O.clone().add(set.signBack);
        post = !set.interior && set.id !== 'hangar' && set.id !== 'street';
      }
      const g = new THREE.Group();
      const board = textPlane(s.text, w, h, { ...style, pad: 0.1 });
      board.position.z = 0.04;
      g.add(board);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.06), mat(style.border, 0.6));
      frame.castShadow = true;
      g.add(frame);
      if (post) {
        const ph = pos.y - O.y - h / 2;
        for (const x of w > 1.2 ? [-w * 0.35, w * 0.35] : [0]) {
          const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, ph, 0.08), mat('#7a4f28', 0.8));
          p.position.set(x, -h / 2 - ph / 2, -0.04);
          p.castShadow = true;
          g.add(p);
        }
      }
      g.position.copy(pos);
      g.rotation.y = ry;
      g.visible = false;
      this.scene.add(g);
      rig.sign = { group: g, center: pos.clone(), size: Math.max(w, h * 1.6) / 2 };
    }
    if (sh.number) {
      const g = new THREE.Group();
      const w = 0.9, h = 0.42;
      const body = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.16), mat('#2a2f3a', 0.5, 0.3));
      body.castShadow = true;
      const face = textPlane(sh.number, w, h, { bg: '#101820', fg: '#ffd23a', glow: '#ffb000', font: 'Inter', pad: 0.08 });
      face.position.z = 0.085;
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.95, 8), mat('#555', 0.6));
      stand.position.y = -0.73;
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.05, 20), mat('#555', 0.6));
      foot.position.y = -1.2;
      g.add(body, face, stand, foot);
      const pos = O.clone().add(V(-0.75, 1.22, 0.95));
      g.position.copy(pos);
      g.rotation.y = 0.2;
      g.visible = false;
      this.scene.add(g);
      rig.counter = { group: g, center: pos.clone() };
    }
    if (sh.fx.includes('crack')) {
      const tex = canvasTexture(256, 256, (c) => {
        c.strokeStyle = '#141016';
        c.lineWidth = 7;
        c.lineCap = 'round';
        let x = 128, y = 128;
        c.beginPath();
        c.moveTo(x, y);
        for (let k = 0; k < 6; k++) {
          x += 22 + 10 * Math.sin(k * 3.1 + i);
          y += 18 * Math.sin(k * 2.3 + i);
          c.lineTo(x, y);
        }
        c.moveTo(128, 128);
        x = 128; y = 128;
        for (let k = 0; k < 5; k++) {
          x -= 20 + 8 * Math.cos(k * 1.7);
          y += 15 * Math.cos(k * 2.9 + i);
          c.lineTo(x, y);
        }
        c.stroke();
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
      m.layers.set(1);
      m.visible = false;
      this.scene.add(m);
      rig.crack = m;
    }
    return rig;
  }

  // ------------------------------------------------ where things are in a shot
  private charFeet(rig: ShotRig, c: CharInShot, t: number) {
    const sh = rig.shot;
    const base = rig.set.origin.clone().add(SLOTS[c.slot] ?? SLOTS.center);
    // two in one slot: side by side
    const same = sh.characters.filter((x) => x.slot === c.slot);
    const k = same.indexOf(c);
    if (same.length > 1) base.x += (k - (same.length - 1) / 2) * 0.75;
    if (c.pose === 'walk') {
      const dir = c.facing === 'left' ? -1 : 1;
      base.x += dir * lerp(-0.6, 0.6, remap(t, sh.start, sh.end));
    }
    return base;
  }
  private heightOf(id: string) {
    return (this.cast.get(id)?.spec.height ?? 1.55);
  }
  private headOf(rig: ShotRig, c: CharInShot, t: number) {
    return this.charFeet(rig, c, t).add(V(0, 0.82 * this.heightOf(c.id), 0));
  }
  /** the shot's subject: a point to aim at and how big it is */
  private subject(rig: ShotRig, t: number): { p: THREE.Vector3; r: number; kind: string } {
    const sh = rig.shot;
    const f = sh.focus || 'set';
    if (f.startsWith('char:')) {
      const c = sh.characters.find((x) => x.id === f.slice(5));
      if (c) return { p: this.headOf(rig, c, t), r: 0.48, kind: 'char' };
    }
    if (f.startsWith('prop:')) {
      const pr = rig.props[Number(f.slice(5))];
      if (pr) {
        const g = pr.group;
        return { p: g.position.clone().add(V(0, g.userData.fy, 0)), r: Math.max(0.15, g.userData.size), kind: g.userData.flat ? 'flat' : 'prop' };
      }
    }
    if (f === 'sign' && rig.sign) return { p: rig.sign.center.clone(), r: rig.sign.size, kind: 'sign' };
    if (f === 'number' && rig.counter) return { p: rig.counter.center.clone(), r: 0.5, kind: 'number' };
    if (sh.characters.length) return { p: this.headOf(rig, sh.characters[0], t), r: 0.48, kind: 'char' };
    if (rig.props.length) {
      const g = rig.props[0].group;
      return { p: g.position.clone().add(V(0, g.userData.fy, 0)), r: Math.max(0.15, g.userData.size), kind: g.userData.flat ? 'flat' : 'prop' };
    }
    return { p: rig.set.origin.clone().add(V(0, 1.2, 0)), r: 2.5, kind: 'set' };
  }

  // ------------------------------------------------ the camera vocabulary
  private camFor(rig: ShotRig, t: number): Cam {
    const sh = rig.shot;
    const u = remap(t, sh.start, sh.end); // 0..1 through the shot
    const e = easeOutCubic(u);
    const eio = easeInOutSine(u);
    const S = this.subject(rig, t);
    const P = S.p;
    const bear = (hash1(rig.seed) - 0.5) * 0.7; // each shot its own angle, front-ish
    const dirAt = (a: number) => V(Math.sin(a), 0, Math.cos(a));
    const around = (a: number, d: number, y: number) => P.clone().addScaledVector(dirAt(a), d).add(V(0, y, 0));
    const fitW = (fov: number, r: number, k = 1.2) => (r * k) / (Math.tan(((fov / 2) * Math.PI) / 180) * (9 / 16));
    const fit = (fov: number, r: number, k = 1.7) => (r * k) / Math.tan(((fov / 2) * Math.PI) / 180) * 0.5 + 0.35;
    const O = rig.set.origin;
    switch (sh.camera) {
      case 'wide_establish': {
        const C = O.clone().add(V(0, 1.1, -0.4));
        const tg = C.lerp(P, 0.35);
        const a = bear * 0.6 + lerp(-0.06, 0.06, eio);
        const d = rig.set.interior ? 6.4 : 8.5;
        return { pos: tg.clone().addScaledVector(dirAt(a), d).add(V(0, rig.set.interior ? 1.5 : 2.4, 0)), tgt: tg, fov: 46 };
      }
      case 'dolly_push_in': {
        const r = Math.max(S.r, 0.35);
        const obj = S.kind !== 'char';
        const d0 = obj ? Math.max(fit(40, r, 4.2), fitW(40, r, 2.0)) : fit(40, r, 4.2);
        const d1 = obj ? Math.max(fit(40, r, 2.3), fitW(40, r, 1.2)) : fit(40, r, 2.3);
        return { pos: around(bear, lerp(d0, d1, e), 0.15), tgt: P.clone().add(V(0, -0.1 * r, 0)), fov: 40 };
      }
      case 'dolly_pull_out': {
        const r = Math.max(S.r, 0.35);
        const d0 = fit(40, r, 2.3), d1 = fit(40, r, 4.4);
        return { pos: around(bear, lerp(d0, d1, e), 0.2), tgt: P.clone(), fov: 40 };
      }
      case 'macro_insert': {
        const r = Math.max(S.r, 0.12);
        // signs and counters are wide: fit their width in the narrow 9:16 frame
        const wide = S.kind === 'sign' || S.kind === 'number';
        // everything must also fit the frame's narrow width, not just its height
        // upright things must also fit the frame's narrow width; flat ones (a wing, a table) show a detail of their top
        const d = wide ? lerp(fitW(34, r, 1.25), fitW(34, r, 1.12), e)
          : S.kind === 'flat' ? lerp(fit(34, r, 2.2), fit(34, r, 1.9), e)
          : lerp(Math.max(fit(34, r, 2.2), fitW(34, r, 1.25)), Math.max(fit(34, r, 1.9), fitW(34, r, 1.1)), e);
        return { pos: around(bear * 0.5, d, S.kind === 'flat' ? 0.9 * r : 0.06 * r), tgt: P.clone(), fov: 34 };
      }
      case 'ecu_face': {
        const steam = sh.characters.some((c) => c.steam);
        const d = lerp(1.45, 1.25, e) + (steam ? 0.35 : 0);
        return { pos: around(bear * 0.6, d, 0.03), tgt: P.clone().add(V(0, steam ? 0.12 : -0.05, 0)), fov: 34 };
      }
      case 'medium': {
        const d = 2.6;
        return { pos: around(bear + lerp(-0.04, 0.04, eio), d, 0.0), tgt: P.clone().add(V(0, -0.35, 0)), fov: 40 };
      }
      case 'ots': {
        const others = sh.characters.filter((c) => `char:${c.id}` !== sh.focus);
        const oh = others.length ? this.headOf(rig, others[0], t) : P.clone().add(V(-0.8, 0, 1.2));
        const dir = oh.clone().sub(P).setY(0).normalize();
        const side = V(dir.z, 0, -dir.x);
        const pos = oh.clone().addScaledVector(dir, 0.55).addScaledVector(side, 0.55).add(V(0, 0.08, 0));
        return { pos: pos.lerp(P, lerp(0, 0.08, e)), tgt: P.clone().add(V(0, -0.1, 0)), fov: 40 };
      }
      case 'ground_track': {
        const x = lerp(-1.4, 1.4, u);
        return { pos: P.clone().add(V(x, -P.y + O.y + 0.35, 2.8)), tgt: P.clone().add(V(x * 0.6, -0.2, 0)), fov: 44 };
      }
      case 'low_tilt_up': {
        const r = Math.max(S.r, 0.4);
        const d = fit(46, r, 2.8);
        const pos = around(bear, d, 0).setY(O.y + 0.3);
        return { pos, tgt: P.clone().add(V(0, lerp(-0.6, 0.15, e) * Math.max(1, r), 0)), fov: 46 };
      }
      case 'crane_up': {
        const r = Math.max(S.r, 0.5);
        const d = fit(44, r, 3.0);
        const k = easeInOutCubic(u);
        return { pos: around(bear, lerp(d, d * 1.3, k), lerp(0.1, 4.5 + r, k)), tgt: P.clone(), fov: 44 };
      }
      case 'crane_down': {
        const r = Math.max(S.r, 0.5);
        const d = fit(44, r, 3.0);
        const k = easeInOutCubic(u);
        return { pos: around(bear, lerp(d * 1.3, d, k), lerp(4.5 + r, 0.15, k)), tgt: P.clone(), fov: 44 };
      }
      case 'orbit_reveal': {
        const r = Math.max(S.r, 0.4);
        const d = fit(42, r, 3.2);
        return { pos: around(bear + lerp(-0.55, 0.55, eio), d, 0.35), tgt: P.clone(), fov: 42 };
      }
      case 'top_down': {
        const r = Math.max(S.r, 0.6);
        const h = fit(44, r, 3.0) * 1.2;
        return { pos: P.clone().add(V(0.01, h, 0.25 + 0.2 * e)), tgt: P.clone(), fov: 44, roll: lerp(0, 0.2, eio) };
      }
      default:
        return { pos: around(bear, 3.2, 0.2), tgt: P.clone(), fov: 42 };
    }
  }

  // ------------------------------------------------ drawing one shot
  private mouth(t: number) {
    for (const x of this.words) {
      if (t < x.s - 0.03 || t >= x.e) continue;
      const k = Math.floor((t - x.s + 0.03) * 15);
      const h = Math.abs(Math.sin(k * 12.9898 + x.s * 78.233) * 43758.5453) % 1;
      return k === 0 ? 2 : h < 0.4 ? 3 : h < 0.65 ? 2 : h < 0.85 ? 4 : 1;
    }
    return 0;
  }

  private alive(id: string, pose: Pose, t: number): Pose {
    const ph = 1.7 * (this.castOrder.indexOf(id) + 1);
    const closed = pose.face === 'laugh' || pose.face === 'sleepy' || pose.face === 'blow';
    return {
      ...pose,
      tilt: (pose.tilt ?? 0) + 0.05 * Math.sin(t * 1.6 + ph) + 0.02 * Math.sin(t * 3.3 + 2 * ph),
      lean: (pose.lean ?? 0) + 0.02 * Math.sin(t * 1.05 + 3 * ph),
      bob: (pose.bob ?? 0) + 2.5 * Math.sin(t * 2.3 + ph),
      blink: pose.blink || (!closed && ((t + ph * 0.61) % 3.2 + 3.2) % 3.2 < 0.09),
    };
  }

  private drawChar(rig: ShotRig, c: CharInShot, t: number) {
    const a = this.cast.get(c.id);
    if (!a) return;
    const sh = rig.shot;
    const feet = this.charFeet(rig, c, t);
    const face = (FACES.has(c.expression) ? c.expression : 'neutral') as Face;
    const walking = c.pose === 'walk';
    const arms = (ARMS.has(c.pose) ? c.pose : 'down') as Arms;
    const k = smoothstep(sh.start, sh.start + 0.35, t);
    // who faces whom: given, or towards the middle of the group
    let turn = 0;
    if (c.facing === 'left') turn = -0.55;
    else if (c.facing === 'right') turn = 0.55;
    else if (sh.characters.length > 1) {
      const mid = sh.characters.reduce((s, x) => s + (SLOTS[x.slot] ?? SLOTS.center).x, 0) / sh.characters.length;
      const mx = (SLOTS[c.slot] ?? SLOTS.center).x;
      turn = mx < mid - 0.1 ? 0.45 : mx > mid + 0.1 ? -0.45 : 0;
    }
    const talk = c.talk ? this.mouth(t) : 0;
    const pose: Pose = {
      face,
      turn,
      look: turn * 1.4,
      arms,
      armsFrom: 'down',
      armsK: arms === 'down' ? 1 : k,
      phase: (t * 1.5) % 1,
      walk: walking ? t * 1.7 : undefined,
      talk: talk || undefined,
      flush: c.flush || face === 'angry' && c.steam ? smoothstep(sh.start, sh.start + 0.5, t) : 0,
      flushColor: '#e2302a',
      emanata: face === 'shock' ? smoothstep(sh.start, sh.start + 0.2, t) : 0,
      shake: c.flush || c.steam ? 2.5 * Math.sin(t * 60) : 0,
    };
    a.place(feet.x, feet.y, feet.z, this.core.camera, c.facing === 'left' && walking);
    a.draw(this.alive(c.id, pose, t));
    this.placed.add(c.id);
    if (c.steam) this.puffsAt(feet.clone().add(V(0, 0.82 * this.heightOf(c.id) + 0.25, 0)), t, sh.start, 'steam');
    if (c.sweat) this.starsAt(feet.clone().add(V(0.25, 0.82 * this.heightOf(c.id) + 0.1, 0.1)), t, 2, '#9fd6ff');
  }

  private puffIdx = 0;
  private puffsAt(p: THREE.Vector3, t: number, t0: number, kind: 'steam' | 'smoke' | 'dust') {
    const n = kind === 'steam' ? 8 : 10;
    for (let i = 0; i < n && this.puffIdx < this.puffs.length; i++) {
      const m = this.puffs[this.puffIdx++];
      const life = kind === 'steam' ? 0.9 : 1.6;
      const age = (((t - t0) + (i / n) * life) % life + life) % life;
      const side = i % 2 ? 1 : -1;
      m.visible = true;
      const mt = m.material as THREE.MeshStandardMaterial;
      if (kind === 'steam') {
        m.position.copy(p).add(V(side * (0.15 + age * 0.35), age * 0.9, 0));
        m.scale.setScalar(0.5 + age * 2.2);
        mt.color.set('#ffffff');
        mt.opacity = 0.9 * (1 - age / life);
      } else if (kind === 'smoke') {
        m.position.copy(p).add(V(Math.sin(i * 2.1) * 0.3 + age * 0.2, age * 1.4, Math.cos(i * 1.3) * 0.2));
        m.scale.setScalar(1.2 + age * 3);
        mt.color.set('#8a8a92');
        mt.opacity = 0.8 * (1 - age / life);
      } else {
        m.position.copy(p).add(V(Math.sin(i * 2.4) * (0.2 + age), 0.1 + age * 0.3, Math.cos(i * 1.9) * (0.2 + age * 0.6)));
        m.scale.setScalar(0.8 + age * 2.5);
        mt.color.set('#d8c49a');
        mt.opacity = 0.7 * (1 - age / life);
      }
    }
  }
  private starIdx = 0;
  private starsAt(p: THREE.Vector3, t: number, n: number, color = '#fffbe0') {
    for (let i = 0; i < n && this.starIdx < this.stars.length; i++) {
      const m = this.stars[this.starIdx++];
      const k = Math.max(0, Math.sin(t * 5 + i * 1.9));
      m.visible = true;
      m.position.copy(p).add(V(Math.sin(i * 2.7) * 0.4, Math.cos(i * 1.7) * 0.3, 0.15));
      m.scale.setScalar(0.2 + 1.2 * k);
      (m.material as THREE.MeshBasicMaterial).color.set(color).multiplyScalar(2.5);
      m.lookAt(this.core.camera.position);
      m.rotateZ(t * 1.5 + i);
    }
  }

  private resetFx() {
    this.puffs.forEach((m) => (m.visible = false));
    this.stars.forEach((m) => (m.visible = false));
    this.puffIdx = 0;
    this.starIdx = 0;
    this.sparks.visible = false;
    this.bits.visible = false;
    this.rain.visible = false;
    this.flash.visible = false;
    this.fire.visible = false;
  }

  private drawFx(rig: ShotRig, t: number) {
    const sh = rig.shot;
    const S = this.subject(rig, t);
    const at = t - sh.start;
    const cam = this.core.camera;
    for (const fx of sh.fx) {
      if (fx === 'sparks') {
        const sp = this.sparks;
        sp.visible = true;
        for (let i = 0; i < sp.count; i++) {
          const life = 0.4;
          const age = (at + (i / sp.count) * life) % life;
          const r1 = hash1(i * 3.1);
          const r2 = hash1(i * 7.7);
          const a = r1 * Math.PI * 2;
          const v = 0.8 + r2 * 1.6;
          const p = S.p.clone().add(V(Math.cos(a) * v * age, v * 0.9 * age - 4.9 * age * age, Math.sin(a) * v * age));
          this.m4.makeTranslation(p.x, p.y, p.z);
          sp.setMatrixAt(i, this.m4);
        }
        sp.instanceMatrix.needsUpdate = true;
      } else if (fx === 'smoke') this.puffsAt(S.p.clone().add(V(0, -0.3, -0.2)), t, sh.start, 'smoke');
      else if (fx === 'dust') this.puffsAt(rig.set.origin.clone().add(V(0, 0.05, 0.4)), t, sh.start, 'dust');
      else if (fx === 'steam') this.puffsAt(S.p.clone().add(V(0, 0.3, 0)), t, sh.start, 'steam');
      else if (fx === 'flash') {
        const k = at / 0.35;
        if (k < 1) {
          this.flash.visible = true;
          this.flash.position.copy(S.p);
          this.flash.scale.setScalar(1 + k * 8);
          (this.flash.material as THREE.MeshBasicMaterial).opacity = 1 - k;
        }
      } else if (fx === 'confetti' || fx === 'money_rain') {
        const b = this.bits;
        b.visible = true;
        const cols = fx === 'money_rain' ? ['#5cbf5a', '#4aa84a', '#7ad86a'] : ['#e2403a', '#2f6fd8', '#ffd23a', '#3fb34f', '#d84a8a'];
        const col = new THREE.Color();
        const q = new THREE.Quaternion();
        const e = new THREE.Euler();
        for (let i = 0; i < b.count; i++) {
          const r1 = hash1(i * 1.3), r2 = hash1(i * 2.9), r3 = hash1(i * 5.1);
          const fall = ((at * (0.6 + r3 * 0.5) + r1 * 4) % 4);
          const p = S.p.clone().add(V((r1 - 0.5) * 4, 2.6 - fall * 1.2, (r2 - 0.5) * 3));
          e.set(at * (2 + r2 * 3) + i, at * 3 + r1 * 6, i);
          q.setFromEuler(e);
          const sc = fx === 'money_rain' ? 2.2 : 1;
          this.m4.compose(p, q, V(sc, sc, sc));
          b.setMatrixAt(i, this.m4);
          b.setColorAt(i, col.set(cols[i % cols.length]));
        }
        b.instanceMatrix.needsUpdate = true;
        if (b.instanceColor) b.instanceColor.needsUpdate = true;
      } else if (fx === 'rain') {
        const r = this.rain;
        r.visible = true;
        const c = cam.position;
        for (let i = 0; i < r.count; i++) {
          const r1 = hash1(i * 1.7), r2 = hash1(i * 4.3), r3 = hash1(i * 9.1);
          const y = 5 - (((t * 9 + r3 * 6) % 6));
          this.m4.makeTranslation(c.x + (r1 - 0.5) * 8, c.y - 2 + y, c.z - 1 - r2 * 6);
          r.setMatrixAt(i, this.m4);
        }
        r.instanceMatrix.needsUpdate = true;
      } else if (fx === 'fire') {
        this.fire.visible = true;
        this.fire.position.copy(S.p).setY(rig.set.origin.y).add(V(0.5, 0, 0.3));
        this.fire.children.forEach((ch, i) => {
          if (ch.userData.flicker) ch.scale.set(1, 1 + 0.18 * Math.sin(t * 17 + i * 2), 1);
        });
      } else if (fx === 'sparkle') this.starsAt(S.p, t, 4);
      else if (fx === 'crack' && rig.crack) {
        const k = smoothstep(sh.start, sh.start + Math.min(0.6, (sh.end - sh.start) * 0.6), t);
        rig.crack.visible = true;
        const toCam = cam.position.clone().sub(S.p).normalize();
        rig.crack.position.copy(S.p).addScaledVector(toCam, Math.max(0.1, S.r * 0.6));
        rig.crack.lookAt(cam.position);
        rig.crack.scale.setScalar(Math.max(0.05, k) * Math.max(0.6, S.r * 1.6));
      }
    }
  }

  private animateProps(rig: ShotRig, t: number) {
    const sh = rig.shot;
    const at = t - sh.start;
    const dur = Math.max(0.2, sh.end - sh.start);
    for (const pr of rig.props) {
      const g = pr.group;
      g.visible = true;
      g.position.copy(pr.base);
      if (pr.def.slot === 'held' && sh.characters.length) {
        // in the first character's hand: up high for raise/up/throw/point, at the waist otherwise
        const c = sh.characters[0];
        const h = this.heightOf(c.id);
        const high = ['raise', 'up', 'throw', 'point', 'wave', 'flag'].includes(c.pose);
        const k = smoothstep(sh.start, sh.start + 0.35, t);
        const y = lerp(0.42 * h, high ? 0.9 * h : 0.42 * h, k) - g.userData.h * 0.5;
        const feet = this.charFeet(rig, c, t);
        const cp = this.core.camera.position;
        const th = Math.atan2(cp.x - feet.x, cp.z - feet.z);
        // the raised hand is on the figure's screen-left (the rig's arm), so step left along the camera's right vector
        const right = V(Math.cos(th), 0, -Math.sin(th));
        const toCam = V(Math.sin(th), 0, Math.cos(th));
        g.position.copy(feet).addScaledVector(right, (high ? -0.3 : 0.3) * h / 1.55).addScaledVector(toCam, 0.12).add(V(0, y, 0));
      }
      g.rotation.set(0, 0, 0);
      const act = pr.def.action ?? 'none';
      if (act === 'spin') g.rotation.y = at * 2.5;
      else if (act === 'shake') g.position.x += 0.03 * Math.sin(t * 55);
      else if (act === 'fall') g.rotation.z = -Math.min(Math.PI / 2, easeOutCubic(remap(at, 0, Math.min(0.7, dur))) * Math.PI / 2);
      else if (act === 'rise') g.position.y += easeOutCubic(remap(at, 0, dur)) * 0.8;
      else if (act === 'bounce') g.position.y += Math.abs(Math.sin(at * 7)) * 0.3 * Math.exp(-at * 1.5);
      else if (act === 'drive') g.position.x += lerp(-2.5, 2.5, remap(at, 0, dur));
      else if (act === 'fly') g.position.add(V(lerp(-1, 1.5, remap(at, 0, dur)), easeOutCubic(remap(at, 0, dur)) * 2.2, 0));
      else if (act === 'break') {
        const k = remap(at, dur * 0.35, dur * 0.35 + 0.6);
        g.rotation.z = -0.9 * k;
        g.position.y -= 0.3 * k;
        g.scale.setScalar(Math.max(0.01, (pr.def.scale ?? 1) * (1 - 0.15 * k)));
      }
      // moving parts
      g.traverse((o) => {
        if (o.userData.spin) o.rotation.y = t * 2;
        if (o.userData.spinZ) o.rotation.z = -t * (act === 'spin' ? 6 : 1.2);
        if (o.userData.wheel && (act === 'drive' || act === 'spin')) o.rotation.y = -t * 8;
        if (o.userData.needle) o.rotation.z = lerp(2.2, -1.6, easeOutCubic(remap(at, 0, Math.min(1.2, dur))));
        if (o.userData.lever) o.rotation.z = act === 'none' ? 0.5 : lerp(0.5, -0.5, easeOutCubic(remap(at, 0, 0.4)));
        if (o.userData.flicker) o.scale.set(1, 1 + 0.18 * Math.sin(t * 17 + o.id), 1);
        if (o.userData.wave) o.rotation.y = 0.15 * Math.sin(t * 4);
      });
      if (act === 'glow') {
        const k = 0.5 + 0.5 * Math.sin(t * 6);
        g.traverse((o) => {
          const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
          if (m && 'emissive' in m && m.emissive) {
            if (o.userData.baseEI === undefined) o.userData.baseEI = m.emissiveIntensity;
          }
        });
        g.scale.setScalar((pr.def.scale ?? 1) * (1 + 0.04 * k));
      }
    }
    if (rig.sign) rig.sign.group.visible = true;
    if (rig.counter) rig.counter.group.visible = true;
  }

  private shotsAt(t: number): [ShotRig, number][] {
    const out: [ShotRig, number][] = [];
    const R = this.rigs;
    for (let i = 0; i < R.length; i++) {
      const s = R[i].shot;
      const inD = s.transition === 'dissolve' && i > 0 ? D / 2 : 0;
      const outD = R[i + 1]?.shot.transition === 'dissolve' ? D / 2 : 0;
      if (t < s.start - inD || t >= s.end + outD) continue;
      let w = 1;
      if (inD > 0 && t < s.start + inD) w = remap(t, s.start - inD, s.start + inD);
      if (outD > 0 && t > s.end - outD) w = Math.min(w, 1 - remap(t, s.end - outD, s.end + outD));
      if (w > 0.001) out.push([R[i], w]);
    }
    if (!out.length) out.push([R[R.length - 1], 1]);
    return out.slice(0, 2);
  }

  private setLook(look: Look, cam: Cam, rig: ShotRig) {
    const s = this.scene;
    this.hemi.color.set(look.hemiSky);
    this.hemi.groundColor.set(look.hemiGround);
    this.hemi.intensity = look.hemi;
    s.environment = this.env[look.envKind];
    s.environmentIntensity = look.env;
    this.key.color.set(look.keyColor);
    this.key.intensity = look.key;
    const half = look.shadow[2];
    const c = rig.set.origin;
    this.key.target.position.set(c.x, 0, c.z);
    this.key.position.set(c.x, 0, c.z).addScaledVector(look.keyDir, 60);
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
    u.uTime.value = this.curT;
    this.sky.mesh.position.copy(cam.pos);
    for (const a of this.cast.values()) (a.colorMat.uniforms.uTint.value as THREE.Color).setRGB(...look.tint);
  }

  private aim(q: THREE.PerspectiveCamera, c: Cam) {
    q.fov = c.fov;
    q.updateProjectionMatrix();
    q.position.copy(c.pos);
    q.up.set(0, 1, 0);
    q.lookAt(c.tgt);
    if (c.roll) q.rotateZ(c.roll);
    q.updateMatrixWorld();
  }

  private handheld(c: Cam, t: number, rig: ShotRig) {
    const d = c.pos.distanceTo(c.tgt);
    const a = 0.006;
    const fw = c.tgt.clone().sub(c.pos).normalize();
    const r = fw.clone().cross(V(0, 1, 0)).normalize();
    const up = r.clone().cross(fw).normalize();
    const yaw = (noise1(t * 2.4, 21) + 0.6 * noise1(t * 5.5, 22)) * a;
    const pitch = (noise1(t * 2.2, 23) + 0.6 * noise1(t * 4.7, 24)) * a * 0.8;
    c.tgt = c.tgt.clone().addScaledVector(r, yaw * d).addScaledVector(up, pitch * d);
    c.roll = (c.roll ?? 0) + noise1(t * 1.2, 25) * 0.005;
    if (rig.shot.fx.includes('shake') || rig.shot.fx.includes('flash')) {
      const at = t - rig.shot.start;
      const k = 0.05 * Math.exp(-at * 5);
      c.pos = c.pos.clone().add(V(Math.sin(t * 71) * k, Math.sin(t * 53 + 1) * k, 0));
    }
    return c;
  }

  private renderShot(rig: ShotRig, t: number, weight: number) {
    this.curT = t;
    this.placed.clear();
    for (const r of this.rigs) {
      for (const p of r.props) p.group.visible = false;
      if (r.sign) r.sign.group.visible = false;
      if (r.counter) r.counter.group.visible = false;
      if (r.crack) r.crack.visible = false;
    }
    this.resetFx();
    const cam = this.handheld(this.camFor(rig, t), t, rig);
    this.aim(this.core.camera, cam);
    this.animateProps(rig, t);
    for (const c of rig.shot.characters) this.drawChar(rig, c, t);
    for (const [id, a] of this.cast) if (!this.placed.has(id)) a.hide();
    this.drawFx(rig, t);
    rig.set.tick?.(t);
    const look = rig.set.look(rig.shot.time ?? 'day');
    this.setLook(look, cam, rig);
    this.scene.updateMatrixWorld();
    const close = rig.shot.camera === 'ecu_face' || rig.shot.camera === 'macro_insert' || rig.shot.camera === 'ots';
    this.core.view(this.scene, weight, {
      clear: new THREE.Color(look.clear),
      ink: look.ink,
      inkFar: 60,
      bloom: look.bloom,
      bloomThreshold: look.bloomThreshold,
      focus: cam.pos.distanceTo(cam.tgt),
      aperture: close ? 0.35 : 0,
    });
    return look;
  }

  frame(t: number) {
    const shots = this.shotsAt(t);
    const two = shots.length === 2;
    this.core.begin();
    const looks: Look[] = [];
    shots.forEach(([rig, w], li) => {
      this.core.setLayer(two ? li : 0);
      looks.push(this.renderShot(rig, t, two ? 1 : w));
    });
    this.core.setLayer(0);
    const gradeOf = (l: Look): Grade => ({ ...DEFAULT_GRADE, ...l.grade });
    if (two) {
      const [[, w0], [, w1]] = shots;
      this.core.finish(gradeOf(looks[0]), gradeOf(looks[1]), w1 / Math.max(1e-6, w0 + w1));
    } else this.core.finish(gradeOf(looks[0]));
  }

  dispose() {
    this.core.dispose();
  }
}

void clamp01;
void fitText;
