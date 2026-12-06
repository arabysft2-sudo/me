// The bean cast: the channel's own 3D characters ("bean people", concept: Direction A). One soft capsule for head and
// torso in matte clay / vinyl-toy material, white sphere eyes with moving pupils, thick rounded brows, a small mouth,
// stubby capsule arms, short legs and chunky shoes. Real geometry (not the old cast's painted cards), so they take the
// set's light and shadows and can be shot from any side.
//
// Units are metres, feet at the origin, facing +z. Everything a shot animates is in BeanPose; draw(pose) applies it.
//   const b = new BeanActor(BEAN_SPECS.pilot); scene.add(b.root, b.blob);
//   b.place(x, 0, z, yaw); b.draw({ expr: 'smug', look: [0.3, 0], arms: 'point' });
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { lerp, rng } from './util';

// ---------------------------------------------------------------- the spec
export type BeanRole =
  | 'pilot' | 'mechanic' | 'boss'
  // silence (The Silence Seller): the salesman, the baker, the grocer, the little girl, townspeople and kids
  | 'salesman' | 'baker' | 'grocer' | 'girl'
  | 'townA' | 'townB' | 'townC' | 'townD' | 'kidA' | 'kidB' | 'kidC';
export type BeanExpr = 'neutral' | 'happy' | 'shocked' | 'smug' | 'angry' | 'worried';
export type BeanArms = 'down' | 'point' | 'up' | 'hips' | 'wave' | 'carry' | 'hold' | 'drum';
export type BeanMouth = 'smile' | 'dot' | 'o' | 'frown' | 'smirk' | 'flat' | 'grin';

export interface BeanSpec {
  name: string;
  body: string; // the clay colour
  brow?: string;
  shoes: 'boots' | 'oxfords';
  shoeColor: string;
  /** pilot: leather aviator cap and goggles; mechanic: tool belt; boss: striped tie */
  outfit: 'aviator' | 'toolbelt' | 'tie' | 'tophat' | 'chef' | 'apron' | 'bow' | 'cap' | 'none';
  /** the accessory's own colour (tophat band, apron stripes, bow, cap) */
  accent?: string;
  /** the resting mouth (neutral face) */
  restMouth?: BeanMouth;
  /** overall size (1 = 1.5 m to the crown) */
  scale?: number;
  seed?: number;
}

export const BEAN_SPECS: Record<BeanRole, BeanSpec> = {
  pilot: { name: 'Pilot', body: '#a94b33', shoes: 'boots', shoeColor: '#8a5430', outfit: 'aviator', restMouth: 'dot', scale: 1.0, seed: 11 },
  mechanic: { name: 'Mechanic', body: '#24806f', shoes: 'boots', shoeColor: '#4a4b4f', outfit: 'toolbelt', restMouth: 'smile', scale: 1.0, seed: 12 },
  boss: { name: 'Boss', body: '#b97c1e', shoes: 'oxfords', shoeColor: '#141416', outfit: 'tie', restMouth: 'smile', scale: 1.02, seed: 13 },
  // silence: the con man (aubergine, tall dark top hat with a gold band), the baker (cobalt, chef's hat), the grocer
  // (olive, striped apron), the little girl (fuchsia, a hair bow), townspeople and kids (no accessory, or a cap)
  salesman: { name: 'Salesman', body: '#6a2c7e', shoes: 'oxfords', shoeColor: '#141416', outfit: 'tophat', accent: '#e2b23a', restMouth: 'smirk', scale: 1.04, seed: 21 },
  baker: { name: 'Baker', body: '#2453c8', shoes: 'boots', shoeColor: '#5a3a26', outfit: 'chef', restMouth: 'smile', scale: 1.06, seed: 22 },
  grocer: { name: 'Grocer', body: '#6e7f22', shoes: 'boots', shoeColor: '#6a4128', outfit: 'apron', accent: '#c8402f', restMouth: 'flat', scale: 1.0, seed: 23 },
  girl: { name: 'Girl', body: '#e0338f', shoes: 'oxfords', shoeColor: '#c81e2a', outfit: 'bow', accent: '#ffd23a', restMouth: 'smile', scale: 0.7, seed: 24 },
  townA: { name: 'TownA', body: '#b5502f', shoes: 'boots', shoeColor: '#5a3a26', outfit: 'none', restMouth: 'smile', scale: 1.0, seed: 31 },
  townB: { name: 'TownB', body: '#1f8a7a', shoes: 'oxfords', shoeColor: '#3a2a20', outfit: 'none', restMouth: 'dot', scale: 0.97, seed: 32 },
  townC: { name: 'TownC', body: '#c98a1c', shoes: 'boots', shoeColor: '#4a4b4f', outfit: 'none', restMouth: 'smile', scale: 1.02, seed: 33 },
  townD: { name: 'TownD', body: '#56739a', shoes: 'oxfords', shoeColor: '#141416', outfit: 'none', restMouth: 'flat', scale: 1.0, seed: 34 },
  kidA: { name: 'KidA', body: '#17998a', shoes: 'oxfords', shoeColor: '#f2f2ee', outfit: 'cap', accent: '#ff7a1a', restMouth: 'smile', scale: 0.64, seed: 41 },
  kidB: { name: 'KidB', body: '#d39a16', shoes: 'oxfords', shoeColor: '#2a5bd8', outfit: 'cap', accent: '#2a5bd8', restMouth: 'dot', scale: 0.62, seed: 42 },
  kidC: { name: 'KidC', body: '#c2553a', shoes: 'boots', shoeColor: '#4a4b4f', outfit: 'none', restMouth: 'smile', scale: 0.7, seed: 43 },
};

// ---------------------------------------------------------------- the pose (every animatable parameter)
export interface BeanPose {
  expr?: BeanExpr;
  /** blend from exprFrom to expr, 0..1 (expressions ease, never snap) */
  exprFrom?: BeanExpr;
  exprK?: number;
  /** override the expression's mouth (lip sync etc.) */
  mouth?: BeanMouth;
  /** 0..1 extra jaw: the mouth opens into an O while talking */
  talk?: number;
  /** pupils: x right, y up, -1..1 (screen sense, as seen facing the character) */
  look?: [number, number];
  /** 0 open .. 1 shut, on top of the expression's lids */
  blink?: number;
  arms?: BeanArms;
  armsFrom?: BeanArms;
  armsK?: number;
  /** which arm points / waves: 'R' (the character's right, screen left) or 'L' */
  hand?: 'L' | 'R';
  /** 0..1 cycle phase for 'wave' */
  phase?: number;
  /** vertical squash and stretch about the feet: 1 none, <1 squash, >1 stretch (volume kept) */
  squash?: number;
  /** walk cycle phase in cycles (undefined = standing); legs, arms and bob follow it */
  walk?: number;
  /** hop height, metres (the body lifts, legs dangle) */
  hop?: number;
  bob?: number; // metres
  lean?: number; // radians forward (+) about the feet
  tilt?: number; // radians sideways
  /** head-and-body twist, radians, on top of place()'s yaw */
  turn?: number;
}

// ---------------------------------------------------------------- the body's shape
// A bean: a flattened round bottom, sides that taper a touch, a round top. Heights in metres at scale 1.
const Y0 = 0.29; // body bottom
const Y1 = 1.5; // crown
const RB = 0.3; // radius at the bottom
const RBV = 0.25; // the bottom's vertical radius (a flatter bottom than top)
const RT = 0.285; // radius at the top
const YB = Y0 + RBV;
const YT = Y1 - RT;

/** body radius at height y */
export function bodyR(y: number) {
  if (y <= Y0 || y >= Y1) return 0;
  if (y < YB) {
    const d = (YB - y) / RBV;
    return RB * Math.sqrt(Math.max(0, 1 - d * d));
  }
  if (y > YT) {
    const d = (y - YT) / RT;
    return RT * Math.sqrt(Math.max(0, 1 - d * d));
  }
  return lerp(RB, RT, (y - YB) / (YT - YB));
}
function bodyDR(y: number) {
  const e = 0.002;
  return (bodyR(y + e) - bodyR(y - e)) / (2 * e);
}
/** a point on the body surface: around-angle th (0 = front, + toward +x), height y, off metres out along the normal */
export function surf(th: number, y: number, off = 0, out = new THREE.Vector3()) {
  const r = bodyR(y);
  const dr = bodyDR(y);
  const l = Math.sqrt(1 + dr * dr);
  const nr = 1 / l;
  const ny = -dr / l;
  return out.set(Math.sin(th) * (r + off * nr), y + off * ny, Math.cos(th) * (r + off * nr));
}
function surfNormal(th: number, y: number) {
  const dr = bodyDR(y);
  return new THREE.Vector3(Math.sin(th), -dr, Math.cos(th)).normalize();
}
/** an empty on the surface: local z out along the normal, local y up along the surface, local x around */
function anchor(th: number, y: number, off = 0) {
  const o = new THREE.Object3D();
  o.position.copy(surf(th, y, off));
  const n = surfNormal(th, y);
  const x = new THREE.Vector3(Math.cos(th), 0, -Math.sin(th));
  const yv = n.clone().cross(x).normalize();
  o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, yv, n));
  return o;
}
/** bend a flat geometry (x = arc length around, y = height, z = offset out) onto the body, centred at angle th0 */
function wrap(g: THREE.BufferGeometry, th0: number, off0 = 0) {
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const r = Math.max(0.05, bodyR(y));
    surf(th0 + x / r, y, off0 + z, v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- materials
let NOISE: THREE.Texture | null = null;
/** a soft, fine grain for the clay (bump), deterministic */
function noiseTex() {
  if (NOISE) return NOISE;
  // Bible §21.2: a finer, quieter grain (512 px, two octaves). It mips away in a wide, so it reads only in an MCU.
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d')!;
  const R = rng(77);
  const img = c.createImageData(S, S);
  // value noise at two scales
  const g1 = Array.from({ length: 64 * 64 }, () => R());
  const g2 = Array.from({ length: 256 * 256 }, () => R());
  const at = (g: number[], n: number, x: number, y: number) => {
    const fx = (x / S) * n;
    const fy = (y / S) * n;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const tx = fx - ix;
    const ty = fy - iy;
    const q = (a: number, b: number) => g[((b % n) + n) % n * n + (((a % n) + n) % n)];
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    return lerp(lerp(q(ix, iy), q(ix + 1, iy), sx), lerp(q(ix, iy + 1), q(ix + 1, iy + 1), sx), sy);
  };
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const v = 0.55 * at(g1, 64, x, y) + 0.45 * at(g2, 256, x, y);
      const k = (y * S + x) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = Math.round(v * 255);
      img.data[k + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 4);
  t.anisotropy = 8;
  NOISE = t;
  return t;
}

/** matte clay / soft vinyl: high roughness, a soft sheen at grazing angles, a little warmth in the shadows */
export function clay(color: string, o: { rough?: number; sheen?: number; bump?: number; coat?: number; warm?: number } = {}) {
  const c = new THREE.Color(color);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  const m = new THREE.MeshPhysicalMaterial({
    color: c,
    // Bible §21.2: clay roughness 0.6-0.7, sheen ~0.25 in a lighter tint of the body, clearcoat at most 0.05
    roughness: o.rough ?? 0.65,
    metalness: 0,
    sheen: Math.min(o.sheen ?? 0.25, 0.3),
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 0.7), Math.min(0.92, hsl.l + 0.3)),
    clearcoat: Math.min(o.coat ?? 0.0, 0.05),
    clearcoatRoughness: 0.45,
    specularIntensity: 0.35,
    bumpMap: noiseTex(),
    bumpScale: (o.bump ?? 0.35) * 0.4,
    // fake subsurface: the body's own colour glows faintly, so the shadow side stays warm, never grey
    emissive: new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.1), hsl.l * 0.5),
    emissiveIntensity: o.warm ?? 0.08,
  });
  return m;
}

/** the ink pass's normal material for the beans: alpha 0 tells core.ts to draw no set ink lines over them */
let INKLESS: THREE.ShaderMaterial | null = null;
function inklessNormal() {
  if (INKLESS) return INKLESS;
  INKLESS = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `varying vec3 vN; void main(){ gl_FragColor = vec4(normalize(vN) * 0.5 + 0.5, 0.0); }`,
  });
  return INKLESS;
}

// ---------------------------------------------------------------- expressions
interface FaceRig {
  // per brow (index 0 = screen-left brow = the character's right): raise (m), angle (rad, + = inner end up), arch
  bRaise: [number, number];
  bAngle: [number, number];
  // upper lids: 0 open, 0.5 half, 1 shut; slant (rad, + = inner corner lower: angry)
  lid: number;
  lidSlant: number;
  eyeScale: number;
  pupil: number; // pupil size
  mouth: BeanMouth;
  mouthX: number; // m, sideways
}
const FACES: Record<BeanExpr, FaceRig> = {
  neutral: { bRaise: [0, 0], bAngle: [-0.06, -0.06], lid: 0, lidSlant: 0, eyeScale: 1, pupil: 1, mouth: 'smile', mouthX: 0 },
  happy: { bRaise: [0.012, 0.012], bAngle: [0.05, 0.05], lid: 0.12, lidSlant: 0, eyeScale: 1, pupil: 1, mouth: 'grin', mouthX: 0 },
  shocked: { bRaise: [0.034, 0.034], bAngle: [0.14, 0.14], lid: 0, lidSlant: 0, eyeScale: 1.17, pupil: 0.86, mouth: 'o', mouthX: 0 },
  smug: { bRaise: [-0.004, 0.012], bAngle: [-0.12, 0.02], lid: 0.48, lidSlant: -0.12, eyeScale: 1, pupil: 1, mouth: 'smirk', mouthX: 0.012 },
  angry: { bRaise: [-0.012, -0.012], bAngle: [-0.5, -0.5], lid: 0.36, lidSlant: 0.35, eyeScale: 1, pupil: 0.95, mouth: 'frown', mouthX: 0 },
  worried: { bRaise: [0.02, 0.02], bAngle: [0.38, 0.38], lid: 0.1, lidSlant: -0.25, eyeScale: 1, pupil: 0.9, mouth: 'flat', mouthX: 0 },
};

// ---------------------------------------------------------------- arm poses: per arm [abduct, forward, twist, elbow]
type ArmAngles = [number, number, number, number];
const ARM_POSES: Record<BeanArms, { R: ArmAngles; L: ArmAngles }> = {
  down: { R: [0.13, 0.05, 0, 0.14], L: [0.13, 0.05, 0, 0.14] },
  point: { R: [0.25, 1.42, 0, 0.08], L: [0.13, 0.05, 0, 0.14] },
  up: { R: [2.45, 0.25, 0, 0.45], L: [2.45, 0.25, 0, 0.45] },
  hips: { R: [0.8, -0.1, -1.45, 1.7], L: [0.8, -0.1, -1.45, 1.7] },
  wave: { R: [2.2, 0.2, 0, 0.7], L: [0.13, 0.05, 0, 0.14] },
  // silence: both arms forward round a crate; one arm up and forward holding a jar near the face; both arms up front (drumming)
  carry: { R: [0.22, 1.05, 0, 0.75], L: [0.22, 1.05, 0, 0.75] },
  hold: { R: [0.12, 2.25, 0, 0.25], L: [0.13, 0.05, 0, 0.14] },
  drum: { R: [0.35, 1.45, 0, 0.9], L: [0.35, 1.45, 0, 0.9] },
};

const BROW = '#2b1912';
const MOUTH = '#2a1510';

// ---------------------------------------------------------------- the actor
export class BeanActor {
  readonly root = new THREE.Group(); // at the feet: place() moves and turns this
  readonly blob: THREE.Mesh; // the soft contact shadow on the ground
  readonly body = new THREE.Group(); // pivot at the body's bottom: squash, lean, bob
  readonly mat: THREE.MeshPhysicalMaterial;
  private yaw = 0;
  private hipL = new THREE.Group();
  private hipR = new THREE.Group();
  private arm: Record<'L' | 'R', { sh: THREE.Group; el: THREE.Group; mitt: THREE.Mesh }>;
  private eyes: { pivot: THREE.Group; ball: THREE.Group; lid: THREE.Mesh; lidPivot: THREE.Group; pupil: THREE.Group; shadePivot: THREE.Group; side: number }[] = [];
  private contacts: THREE.Mesh[] = [];
  private brows: { g: THREE.Group; base: THREE.Vector3; side: number }[] = [];
  private mouths: Record<BeanMouth, THREE.Object3D>;
  private mouthAnchor: THREE.Object3D;
  private meshes: THREE.Mesh[] = [];
  readonly scale: number;

  constructor(readonly spec: BeanSpec) {
    this.scale = spec.scale ?? 1;
    this.mat = clay(spec.body);
    const PIV = Y0 + 0.02;
    this.root.add(this.body);
    this.body.position.y = PIV;
    const inner = new THREE.Group(); // body-space (feet origin) under the pivot
    inner.position.y = -PIV;
    this.body.add(inner);

    // the bean
    const prof: THREE.Vector2[] = [];
    const N = 48;
    for (let i = 0; i <= N; i++) {
      const a = -Math.PI / 2 + (i / N) * (Math.PI / 2);
      prof.push(new THREE.Vector2(Math.max(1e-4, RB * Math.cos(a)), YB + RBV * Math.sin(a)));
    }
    for (let i = 1; i < 24; i++) {
      const y = lerp(YB, YT, i / 24);
      prof.push(new THREE.Vector2(bodyR(y), y));
    }
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * (Math.PI / 2);
      prof.push(new THREE.Vector2(Math.max(1e-4, RT * Math.cos(a)), YT + RT * Math.sin(a)));
    }
    const bodyGeo = new THREE.LatheGeometry(prof, 128);
    // lathe starts at +z going to +x? Lathe sweeps from +z? it puts phi=0 at (sin 0, ., cos 0) = +z. fine either way.
    this.add(bodyGeo, this.mat, inner);

    // ------------------------------------------------ face
    const browCol = spec.brow ?? BROW;
    const browMat = clay(browCol, { rough: 0.55, sheen: 0.25, bump: 0.1, warm: 0.02 });
    // Bible §21.2: the eye white and pupil are soft and matte; the gloss is a separate clear cornea shell over them
    const eyeMat = new THREE.MeshPhysicalMaterial({ color: '#fbfaf6', roughness: 0.42, clearcoat: 0.1, clearcoatRoughness: 0.3, sheen: 0 });
    const pupilMat = new THREE.MeshPhysicalMaterial({ color: '#1c120e', roughness: 0.3, clearcoat: 0.2, clearcoatRoughness: 0.2, vertexColors: true, transparent: true });
    const corneaMat = corneaMaterial();
    const lidShadeMat = new THREE.MeshBasicMaterial({ color: '#2a1410', vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const lidMat = clay(spec.body, { bump: 0.15 });
    const EY = 1.165; // eye centre height
    const ER = 0.047; // eye radius
    const ETH = 0.3; // eye spread (rad around)
    for (const side of [-1, 1]) {
      const a = anchor(side * ETH, EY, 0);
      inner.add(a);
      const pivot = new THREE.Group();
      pivot.position.z = -0.32 * ER; // the eye is set into the body, two thirds proud
      a.add(pivot);
      const ball = new THREE.Group();
      pivot.add(ball);
      this.add(new THREE.SphereGeometry(ER, 96, 64), eyeMat, ball).receiveShadow = false;
      const pupil = new THREE.Group();
      ball.add(pupil);
      // the pupil: a cap of a slightly bigger sphere, around +z. Its rim is feathered (alpha 1 inside 0.58 rad, 0 at
      // 0.66) so the 50% edge stays where the old hard edge was (0.62): same size, soft edge.
      const pg = new THREE.SphereGeometry(ER * 1.012, 96, 24, 0, Math.PI * 2, 0, PUPIL_TH);
      featherCap(pg, 0.58, PUPIL_TH);
      pg.rotateX(Math.PI / 2);
      const pm = this.add(pg, pupilMat, pupil);
      pm.receiveShadow = false;
      pm.castShadow = false;
      pm.renderOrder = 2;
      // the soft upper-lid shadow on the eye white: a thin dark band just under the lid's edge, on a pivot that follows
      // the lid down (and stays at the top of the eye when the lid is tucked away)
      const shadePivot = new THREE.Group();
      pivot.add(shadePivot);
      const sg = new THREE.SphereGeometry(ER * 1.006, 96, 16, 0, Math.PI * 2, Math.PI / 2 - 0.02, 0.62);
      fadeBand(sg, Math.PI / 2 - 0.02, 0.62, 0.42);
      const shade = this.overlay(sg, lidShadeMat, shadePivot);
      shade.renderOrder = 1;
      // the cornea: a clear shell over the front of the eye that only adds the lights' and the room's highlights
      const cg = new THREE.SphereGeometry(ER * 1.062, 96, 32, 0, Math.PI * 2, 0, 1.22);
      featherCap(cg, 0.7, 1.22); // fades out before it meets the body: no bright fresnel ring round the eye
      cg.rotateX(Math.PI / 2);
      const cornea = this.overlay(cg, corneaMat, ball);
      cornea.renderOrder = 3;
      // the catchlight (moves with the pupil): unchanged, a round white dot
      const cl = new THREE.Mesh(new THREE.SphereGeometry(ER * 0.12, 32, 24), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      cl.position.set(-ER * 0.22, ER * 0.25, ER * 0.98);
      pupil.add(cl);
      // the upper lid: a hemisphere shell in body colour, swung down over the eye
      const lidPivot = new THREE.Group();
      pivot.add(lidPivot);
      const lg = new THREE.SphereGeometry(ER * 1.07, 96, 48, 0, Math.PI * 2, 0, Math.PI / 2);
      const lid = this.add(lg, lidMat, lidPivot);
      this.eyes.push({ pivot, ball, lid, lidPivot, pupil, shadePivot, side });
    }
    // blush: very soft round flushes under the eyes (Bible §21.2b c): body colour pushed to red, ~0.18 at the centre
    const blushMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.body).lerp(new THREE.Color('#ff3a4a'), 0.55),
      roughness: 0.8,
      map: blushTex(),
      transparent: true,
      opacity: 0.18 / 0.9,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    for (const side of [-1, 1]) {
      const bg = new THREE.PlaneGeometry(0.06, 0.06, 16, 16);
      bg.translate(0, 1.09, 0);
      this.overlay(wrap(bg, side * 0.385, 0.0015), blushMat, inner);
    }
    // the bean-seed mark on the back (Bible §21.2b a): a small embossed kidney bean, 15% of the body's height below
    // the shoulder line, 8% of the body's width across, in the body colour 12% darker
    {
      const W = 0.08 * 2 * RB; // 0.048 m
      const sh = new THREE.Shape();
      const n = 48;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        // an ellipse with a soft notch at the top (the hilum): a bean seed
        const notch = 1 - 0.28 * Math.exp(-Math.pow(a - Math.PI / 2, 2) / 0.18);
        const x = (W / 2) * Math.cos(a);
        const y = W * 0.34 * Math.sin(a) * (Math.sin(a) > 0 ? notch : 1);
        if (i === 0) sh.moveTo(x, y);
        else sh.lineTo(x, y);
      }
      const eg = new THREE.ExtrudeGeometry(sh, { depth: 0.0008, bevelEnabled: true, bevelThickness: 0.0022, bevelSize: 0.0035, bevelSegments: 6, curveSegments: 48 });
      const SEED_Y = 0.85 - 0.15 * (Y1 - Y0);
      eg.translate(0, SEED_Y, -0.0012);
      const seedMat = clay(shade(spec.body, 0.88), { bump: 0.1 });
      this.add(wrap(tess(eg, 0.006), Math.PI, 0), seedMat, inner);
    }
    // brows: thick rounded tubes hugging the head, each on its own anchor so it can lift and turn
    const BY = 1.255;
    for (const side of [-1, 1]) {
      const a = anchor(side * 0.31, BY, 0.0);
      inner.add(a);
      const g = new THREE.Group();
      a.add(g);
      const rr = bodyR(BY);
      const pts: THREE.Vector3[] = [];
      const L = 0.115;
      for (let i = 0; i <= 12; i++) {
        const u = i / 12 - 0.5;
        const x = u * L;
        pts.push(new THREE.Vector3(x, 0.014 * (1 - 4 * u * u), -(x * x) / (2 * rr) + 0.006));
      }
      const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.02, 24, false);
      this.add(tg, browMat, g);
      // round end caps
      for (const p of [pts[0], pts[pts.length - 1]]) {
        const cap = this.add(new THREE.SphereGeometry(0.02, 32, 24), browMat, g);
        cap.position.copy(p);
      }
      this.brows.push({ g, base: g.position.clone(), side });
    }
    // mouths: all built once, one shown
    this.mouthAnchor = anchor(0, 1.075, 0);
    inner.add(this.mouthAnchor);
    const mouthMat = clay(MOUTH, { rough: 0.5, sheen: 0.1, bump: 0.05, warm: 0 });
    const rM = bodyR(1.075);
    const curve = (w: number, bend: number, skew = 0, thick = 0.0085) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 10; i++) {
        const u = i / 10 - 0.5;
        const x = u * w;
        pts.push(new THREE.Vector3(x, bend * 4 * u * u - bend + skew * u, -(x * x) / (2 * rM) + 0.003));
      }
      const g = new THREE.Group();
      this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, thick, 16, false), mouthMat, g);
      for (const p of [pts[0], pts[pts.length - 1]]) this.add(new THREE.SphereGeometry(thick, 24, 16), mouthMat, g).position.copy(p);
      this.mouthAnchor.add(g);
      return g;
    };
    const blobMouth = (sx: number, sy: number) => {
      const g = new THREE.Group();
      const m = this.add(new THREE.SphereGeometry(1, 64, 32), mouthMat, g);
      m.scale.set(sx, sy, 0.012);
      m.position.z = -0.004;
      this.mouthAnchor.add(g);
      return g;
    };
    this.mouths = {
      smile: curve(0.062, 0.011),
      grin: curve(0.08, 0.02, 0, 0.0095),
      frown: curve(0.058, -0.01),
      flat: curve(0.05, 0.0),
      smirk: curve(0.058, 0.004, 0.02),
      dot: blobMouth(0.011, 0.014),
      o: blobMouth(0.023, 0.032),
    };

    // ------------------------------------------------ arms: capsules from inside the shoulder, a slight bend, a round mitt
    const armMat = this.mat;
    const AR = 0.05;
    const mk = (side: 'L' | 'R') => {
      const s = side === 'L' ? 1 : -1; // L = the character's left = +x
      const sh = new THREE.Group();
      sh.position.copy(surf(s * Math.PI / 2, 0.85, -0.012));
      inner.add(sh);
      // the shoulder blend: a sphere half inside the body
      this.add(new THREE.SphereGeometry(AR * 1.12, 96, 48), armMat, sh);
      const up = this.add(new THREE.CapsuleGeometry(AR, 0.17, 16, 96), armMat, sh);
      up.position.y = -0.085;
      const el = new THREE.Group();
      el.position.y = -0.17;
      sh.add(el);
      const lo = this.add(new THREE.CapsuleGeometry(AR * 0.98, 0.15, 16, 96), armMat, el);
      lo.position.y = -0.075;
      const mitt = this.add(new THREE.SphereGeometry(AR * 1.18, 96, 48), armMat, el);
      mitt.position.y = -0.17;
      mitt.scale.set(1, 1.15, 0.92);
      return { sh, el, mitt };
    };
    this.arm = { L: mk('L'), R: mk('R') };

    // ------------------------------------------------ legs and shoes
    const legMat = this.mat;
    for (const [hip, s] of [[this.hipL, 1], [this.hipR, -1]] as [THREE.Group, number][]) {
      hip.position.set(s * 0.115, 0.36, 0);
      this.root.add(hip);
      const leg = this.add(new THREE.CapsuleGeometry(0.062, 0.22, 16, 96), legMat, hip);
      leg.position.y = -0.17;
      const shoe = this.shoe(spec);
      shoe.position.set(s * 0.008, -0.36, 0.015);
      hip.add(shoe);
    }

    // ------------------------------------------------ outfit
    if (spec.outfit === 'aviator') this.aviator(inner);
    if (spec.outfit === 'toolbelt') this.toolbelt(inner);
    if (spec.outfit === 'tie') this.tie(inner);
    if (spec.outfit === 'tophat') this.tophat(inner, spec.accent ?? '#e2b23a');
    if (spec.outfit === 'chef') this.chef(inner);
    if (spec.outfit === 'apron') this.apron(inner, spec.accent ?? '#c8402f');
    if (spec.outfit === 'bow') this.bow(inner, spec.accent ?? '#ffd23a');
    if (spec.outfit === 'cap') this.cap(inner, spec.accent ?? '#ff7a1a');

    this.root.scale.setScalar(this.scale);

    // contact shadow
    const bt = blobTex();
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false, color: '#3a2414', opacity: 0.6 }));
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.scale.set(0.95 * this.scale, 0.7 * this.scale, 1);
    this.blob.renderOrder = 1;
    this.blob.layers.set(1); // not in the ink pass
    // Bible §21.2: a tight, darker contact shadow under each shoe (the blob above is the soft wide one)
    const cMat = new THREE.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false, color: '#24140a', opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    for (const s of [1, -1]) {
      const c = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), cMat.clone());
      c.rotation.x = -Math.PI / 2;
      c.position.set(s * 0.123, 0.006, 0.05);
      c.scale.set(0.24, 0.36, 1);
      c.renderOrder = 1;
      c.layers.set(1);
      this.root.add(c);
      this.contacts.push(c);
    }
    this.draw({});
  }

  /** a see-through overlay (cornea, lid shade, blush): no shadows, layer 2 only (kept out of the ink, normal and AO
   *  passes, which see layer 0), drawn in the colour pass */
  private overlay(g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D) {
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.layers.set(2);
    parent.add(mesh);
    return mesh;
  }

  private add(g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D) {
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.normalMaterial = inklessNormal();
    parent.add(mesh);
    this.meshes.push(mesh);
    return mesh;
  }

  // ------------------------------------------------ shoes
  private shoe(spec: BeanSpec) {
    const g = new THREE.Group();
    if (spec.shoes === 'boots') {
      const m = clay(spec.shoeColor, { rough: 0.55, sheen: 0.3, bump: 0.5, coat: 0.15, warm: 0.04 });
      const sole = soleMat();
      const foot = this.add(new RoundedBoxGeometry(0.165, 0.095, 0.235, 8, 0.045), m, g);
      foot.position.set(0, 0.058, 0.03);
      const toe = this.add(new THREE.SphereGeometry(0.083, 96, 48), m, g);
      toe.position.set(0, 0.062, 0.085);
      toe.scale.set(1, 0.68, 0.85);
      const shaft = this.add(new THREE.CylinderGeometry(0.083, 0.088, 0.13, 96), m, g);
      shaft.position.set(0, 0.135, -0.005);
      const cuff = this.add(new THREE.TorusGeometry(0.083, 0.014, 16, 96), m, g);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, 0.2, -0.005);
      const s = this.add(new RoundedBoxGeometry(0.172, 0.025, 0.25, 6, 0.011), sole, g);
      s.position.set(0, 0.0125, 0.032);
    } else {
      const m = new THREE.MeshPhysicalMaterial({ color: spec.shoeColor, roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.12, sheen: 0 });
      const sole = soleMat();
      const foot = this.add(new RoundedBoxGeometry(0.155, 0.085, 0.255, 8, 0.04), m, g);
      foot.position.set(0, 0.05, 0.045);
      const toe = this.add(new THREE.SphereGeometry(0.078, 96, 48), m, g);
      toe.position.set(0, 0.05, 0.11);
      toe.scale.set(1, 0.6, 0.9);
      const heel = this.add(new THREE.CylinderGeometry(0.07, 0.074, 0.07, 96), m, g);
      heel.position.set(0, 0.075, -0.035);
      // laces: three short bars across the instep
      const lace = clay('#3a3634', { rough: 0.6, warm: 0 });
      for (let i = 0; i < 3; i++) {
        const b = this.add(new THREE.CapsuleGeometry(0.0045, 0.045, 8, 24), lace, g);
        b.rotation.z = Math.PI / 2;
        b.position.set(0, 0.096 - i * 0.007, 0.03 + i * 0.022);
        b.rotation.x = -0.35;
      }
      const s = this.add(new RoundedBoxGeometry(0.162, 0.022, 0.272, 6, 0.01), sole, g);
      s.position.set(0, 0.011, 0.047);
    }
    return g;
  }

  // ------------------------------------------------ the pilot's leather cap and goggles
  private aviator(inner: THREE.Object3D) {
    const leather = clay('#7d4f33', { rough: 0.6, sheen: 0.35, bump: 0.9, coat: 0.12, warm: 0.04 });
    const dark = clay('#6a4129', { rough: 0.65, sheen: 0.3, bump: 0.7, warm: 0.03 });
    const T = 0.042; // the leather's thickness off the head
    const R = RT + T;
    // the shell: a dome whose edge sits low at the back and over the ears, high over the brows
    const edge = (phi: number) => {
      const c = Math.cos(phi); // 1 front, -1 back
      return THREE.MathUtils.degToRad(lerp(98, 64, (c + 1) / 2) - 6 * Math.max(0, Math.sin(phi) ** 2 - 0.5));
    };
    const shell = (rad: number) => {
      const segU = 128;
      const segV = 40;
      const pos: number[] = [];
      const idx: number[] = [];
      for (let j = 0; j <= segV; j++)
        for (let i = 0; i <= segU; i++) {
          const phi = (i / segU) * Math.PI * 2;
          const th = (j / segV) * edge(phi);
          const y = YT + rad * Math.cos(th);
          // below the top cap the head is a cylinder: keep the cap off it
          const rr = th > Math.PI / 2 ? bodyR(Math.min(YT, y)) + (rad - RT) : rad * Math.sin(th);
          pos.push(Math.sin(phi) * rr, th > Math.PI / 2 ? YT - (th - Math.PI / 2) * rad : y, Math.cos(phi) * rr);
        }
      for (let j = 0; j < segV; j++)
        for (let i = 0; i < segU; i++) {
          const a = j * (segU + 1) + i;
          const b = a + segU + 1;
          idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const uv: number[] = [];
      for (let j = 0; j <= segV; j++) for (let i = 0; i <= segU; i++) uv.push(i / segU, j / segV);
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      return g;
    };
    this.add(shell(R), leather, inner);
    // the rolled rim along the edge
    const rim: THREE.Vector3[] = [];
    for (let i = 0; i < 80; i++) {
      const phi = (i / 80) * Math.PI * 2;
      const th = edge(phi);
      const rr = th > Math.PI / 2 ? bodyR(YT) + T * 0.6 : (RT + T * 0.6) * Math.sin(th);
      const y = th > Math.PI / 2 ? YT - (th - Math.PI / 2) * R : YT + (RT + T * 0.6) * Math.cos(th);
      rim.push(new THREE.Vector3(Math.sin(phi) * rr, y, Math.cos(phi) * rr));
    }
    this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true), 256, 0.024, 24, true), dark, inner);
    // a seam over the crown, front to back
    const seam: THREE.Vector3[] = [];
    for (let i = 0; i <= 30; i++) {
      const th = lerp(-edge(Math.PI) * 0.97, edge(0) * 0.97, i / 30);
      seam.push(new THREE.Vector3(0, YT + (R + 0.002) * Math.cos(th), (R + 0.002) * Math.sin(th)));
    }
    this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seam), 96, 0.007, 16, false), dark, inner);
    // ear flaps: rounded pads hanging over the sides, bent onto the head
    for (const s of [-1, 1]) {
      const sh = new THREE.Shape();
      const w = 0.085;
      sh.moveTo(-w, 0.05);
      sh.lineTo(-w, -0.17);
      sh.quadraticCurveTo(-w, -0.25, 0, -0.255);
      sh.quadraticCurveTo(w, -0.25, w, -0.17);
      sh.lineTo(w, 0.05);
      sh.lineTo(-w, 0.05);
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.012, bevelSegments: 4, curveSegments: 16 });
      g.translate(0, 1.255, 0);
      // subdivide for a clean wrap
      const flap = this.add(wrap(tess(g, 0.012), s * 1.2, -0.004), leather, inner);
      void flap;
    }
    // goggles pushed up on the front of the cap: two lenses, their frames, a bridge and a strap
    const metal = new THREE.MeshPhysicalMaterial({ color: '#6b5643', roughness: 0.42, metalness: 0.55, clearcoat: 0.3 });
    const glass = new THREE.MeshPhysicalMaterial({ color: '#6f7d80', roughness: 0.06, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.4 });
    const pad = clay('#5a3a26', { rough: 0.7, bump: 0.6, warm: 0.03 });
    const GTH = 0.8; // polar angle of the goggles from the crown
    const gogAt = (phi: number, off: number) => {
      const n = new THREE.Vector3(Math.sin(GTH) * Math.sin(phi), Math.cos(GTH), Math.sin(GTH) * Math.cos(phi));
      return { p: new THREE.Vector3(0, YT, 0).addScaledVector(n, R + off), n };
    };
    for (const s of [-1, 1]) {
      const { p, n } = gogAt(s * 0.37, 0.022);
      const o = new THREE.Group();
      o.position.copy(p);
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      inner.add(o);
      const cup = this.add(new THREE.CylinderGeometry(0.068, 0.074, 0.05, 96), pad, o);
      cup.rotation.x = Math.PI / 2;
      const ring = this.add(new THREE.TorusGeometry(0.064, 0.014, 24, 96), metal, o);
      ring.position.z = 0.027;
      const lens = this.add(new THREE.SphereGeometry(0.066, 96, 24, 0, Math.PI * 2, 0, 0.5), glass, o);
      lens.rotation.x = Math.PI / 2;
      lens.position.z = -0.032;
      lens.scale.set(1, 1, 1);
    }
    // the bridge between the lenses
    const b0 = gogAt(-0.13, 0.035).p;
    const b1 = gogAt(0.13, 0.035).p;
    const bm = gogAt(0, 0.045).p;
    this.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(b0, bm, b1), 12, 0.011, 8, false), metal, inner);
    // the strap around the cap at the goggles' latitude, from lens to lens round the back
    const strap: THREE.Vector3[] = [];
    for (let i = 0; i <= 40; i++) {
      const phi = lerp(0.5, Math.PI * 2 - 0.5, i / 40);
      strap.push(gogAt(phi, 0.006).p);
    }
    const sg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strap), 80, 0.011, 8, false);
    sg.scale(1, 1, 1);
    const st = this.add(sg, pad, inner);
    st.scale.set(1, 1, 1);
  }

  // ------------------------------------------------ the mechanic's tool belt
  private toolbelt(inner: THREE.Object3D) {
    const leather = clay('#6e4128', { rough: 0.6, sheen: 0.35, bump: 1.0, coat: 0.1, warm: 0.04 });
    const leather2 = clay('#7d4c2e', { rough: 0.62, sheen: 0.35, bump: 1.0, coat: 0.1, warm: 0.04 });
    const steel = new THREE.MeshPhysicalMaterial({ color: '#c9ccd0', roughness: 0.28, metalness: 0.9, clearcoat: 0.2 });
    const BY = 0.545;
    // the band: a ring that follows the body
    const prof = [
      new THREE.Vector2(bodyR(BY - 0.035) + 0.002, BY - 0.035),
      new THREE.Vector2(bodyR(BY - 0.035) + 0.02, BY - 0.035),
      new THREE.Vector2(bodyR(BY + 0.035) + 0.02, BY + 0.035),
      new THREE.Vector2(bodyR(BY + 0.035) + 0.002, BY + 0.035),
    ];
    const ring = new THREE.LatheGeometry(prof, 128);
    this.add(ring, leather, inner);
    // stitch lines
    for (const dy of [-0.026, 0.026]) {
      const t = this.add(new THREE.TorusGeometry(bodyR(BY + dy) + 0.021, 0.0025, 8, 128), clay('#a8784e', { warm: 0 }), inner);
      t.rotation.x = Math.PI / 2;
      t.position.y = BY + dy;
    }
    // the buckle (a steel frame and its prong) at the front
    const fr = new THREE.Shape();
    fr.moveTo(-0.045, -0.042);
    fr.lineTo(0.045, -0.042);
    fr.lineTo(0.045, 0.042);
    fr.lineTo(-0.045, 0.042);
    fr.lineTo(-0.045, -0.042);
    const hole = new THREE.Path();
    hole.moveTo(-0.031, -0.028);
    hole.lineTo(-0.031, 0.028);
    hole.lineTo(0.031, 0.028);
    hole.lineTo(0.031, -0.028);
    hole.lineTo(-0.031, -0.028);
    fr.holes.push(hole);
    const bg = new THREE.ExtrudeGeometry(fr, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 3 });
    bg.translate(0, BY, 0);
    this.add(wrap(tess(bg, 0.01), 0, 0.022), steel, inner);
    const tongue = new RoundedBoxGeometry(0.075, 0.05, 0.008, 2, 0.003);
    tongue.translate(0.0, BY, 0);
    this.add(wrap(tess(tongue, 0.01), 0.05, 0.022), leather2, inner);
    // pouches on either hip
    for (const s of [-1, 1]) {
      const th = s * 0.78;
      const a = anchor(th, 0.47, 0.05);
      inner.add(a);
      const p = this.add(new RoundedBoxGeometry(0.17, 0.16, 0.07, 8, 0.025), leather2, a);
      p.rotation.x = -0.06;
      const flap = this.add(new RoundedBoxGeometry(0.175, 0.03, 0.078, 6, 0.012), leather, a);
      flap.position.y = 0.07;
      const st = this.add(new RoundedBoxGeometry(0.15, 0.003, 0.004, 1, 0.001), clay('#a8784e', { warm: 0 }), a);
      st.position.set(0, -0.055, 0.037);
      const rivet = new THREE.SphereGeometry(0.008, 24, 16);
      for (const x of [-0.07, 0.07]) this.add(rivet, steel, a).position.set(x, 0.06, 0.04);
      // tools standing out of the pouch
      if (s < 0) {
        // two wrenches (screen left)
        for (const [x, rz, h] of [[-0.04, 0.2, 0.17], [0.03, -0.1, 0.15]] as [number, number, number][]) {
          const w = new THREE.Group();
          w.position.set(x, 0.07, 0.0);
          w.rotation.z = rz;
          a.add(w);
          const hd = this.add(new RoundedBoxGeometry(0.022, h, 0.01, 4, 0.004), steel, w);
          hd.position.y = h / 2 - 0.04;
          const head = this.add(new THREE.TorusGeometry(0.026, 0.011, 16, 64, Math.PI * 1.5), steel, w);
          head.position.y = h - 0.03;
          head.rotation.z = -Math.PI * 0.5 + Math.PI * 0.225 + Math.PI;
          head.rotation.z = Math.PI * 1.725;
        }
      } else {
        // a red screwdriver and a thin steel one (screen right)
        const sd = (x: number, rz: number, col: string, len: number) => {
          const g = new THREE.Group();
          g.position.set(x, 0.05, 0.005);
          g.rotation.z = rz;
          a.add(g);
          const shaft = this.add(new THREE.CylinderGeometry(0.0045, 0.0045, len, 24), steel, g);
          shaft.position.y = len / 2;
          const hnd = this.add(new THREE.CapsuleGeometry(0.0145, 0.06, 12, 48), clay(col, { rough: 0.35, sheen: 0.1, coat: 0.6, bump: 0.05, warm: 0.05 }), g);
          hnd.position.y = len + 0.035;
        };
        sd(0.03, -0.12, '#d6322a', 0.07);
        sd(-0.025, 0.1, '#e8b21f', 0.05);
      }
    }
  }

  // ------------------------------------------------ the boss's striped tie
  private tie(inner: THREE.Object3D) {
    const tex = tieTex();
    const m = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.55, sheen: 0.6, sheenRoughness: 0.4, sheenColor: new THREE.Color('#d08aa0'), bumpMap: noiseTex(), bumpScale: 0.15 });
    const TOP = 0.925;
    const knot = new THREE.Shape();
    knot.moveTo(-0.034, 0);
    knot.lineTo(0.034, 0);
    knot.lineTo(0.02, -0.05);
    knot.lineTo(-0.02, -0.05);
    knot.lineTo(-0.034, 0);
    const kg = new THREE.ExtrudeGeometry(knot, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.008, bevelSegments: 4 });
    kg.translate(0, TOP, 0);
    this.add(wrap(tess(kg, 0.008), 0, 0.006), m, inner);
    const blade = new THREE.Shape();
    blade.moveTo(-0.02, -0.045);
    blade.lineTo(0.02, -0.045);
    blade.lineTo(0.05, -0.29);
    blade.lineTo(0.0, -0.335);
    blade.lineTo(-0.05, -0.29);
    blade.lineTo(-0.02, -0.045);
    const bgeo = new THREE.ExtrudeGeometry(blade, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.005, bevelSegments: 3 });
    bgeo.translate(0, TOP, 0);
    this.add(wrap(tess(bgeo, 0.01), 0, 0.004), m, inner);
    // texture scale: shape units are metres, so stripes repeat every ~2.5 cm
    tex.repeat.set(14, 14);
  }

  // ------------------------------------------------ silence's accessories (simple shapes on the body's surface)
  /** the salesman's tall dark top hat with a gold band, worn a touch to one side */
  private tophat(inner: THREE.Object3D, band: string) {
    const felt = clay('#1f1826', { rough: 0.7, sheen: 0.5, bump: 0.4, warm: 0.03 });
    const gold = clay(band, { rough: 0.45, sheen: 0.3, coat: 0.3, bump: 0.1, warm: 0.06 });
    const g = new THREE.Group();
    g.position.set(0.01, 1.405, 0);
    g.rotation.z = -0.09;
    g.rotation.x = -0.04;
    inner.add(g);
    const brim = this.add(new THREE.CylinderGeometry(0.345, 0.345, 0.028, 128), felt, g);
    brim.position.y = 0.0;
    const rimT = this.add(new THREE.TorusGeometry(0.345, 0.016, 24, 128), felt, g);
    rimT.rotation.x = Math.PI / 2;
    // the crown and the band as lathes with soft rounded edges (same radii and heights as the old cylinders)
    const crown = this.add(softCylinder(0.212, 0.2, 0.4, 0.012, true, true), felt, g);
    crown.position.y = 0.214;
    const band2 = this.add(softCylinder(0.205, 0.203, 0.075, 0.004, true, true), gold, g);
    band2.position.y = 0.06;
  }
  /** the baker's tall white chef's hat */
  private chef(inner: THREE.Object3D) {
    const cloth = clay('#f7f4ec', { rough: 0.75, sheen: 0.35, bump: 0.5, warm: 0.02 });
    const g = new THREE.Group();
    g.position.set(0, 1.39, 0);
    inner.add(g);
    const band = this.add(softCylinder(0.228, 0.212, 0.15, 0.01, true, true), cloth, g);
    band.position.y = 0.075;
    const puff = this.add(new THREE.SphereGeometry(0.26, 128, 64), cloth, g);
    puff.position.y = 0.27;
    puff.scale.set(1, 0.72, 1);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      const p = this.add(new THREE.SphereGeometry(0.13, 96, 48), cloth, g);
      p.position.set(Math.sin(a) * 0.15, 0.36, Math.cos(a) * 0.15);
    }
  }
  /** the grocer's striped apron, bent onto the front of the body, with a waist tie and a pocket */
  private apron(inner: THREE.Object3D, stripe: string) {
    const tex = canvasTex(128, 128, (c) => {
      c.fillStyle = '#f4ecd6';
      c.fillRect(0, 0, 128, 128);
      c.fillStyle = stripe;
      for (let x = 0; x < 128; x += 32) c.fillRect(x + 4, 0, 14, 128);
    });
    tex.repeat.set(1, 1);
    const m = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.75, sheen: 0.3, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffffff'), bumpMap: noiseTex(), bumpScale: 0.3, side: THREE.DoubleSide });
    const g = new THREE.PlaneGeometry(0.5, 0.56, 24, 24);
    g.translate(0, 0.72, 0);
    this.add(wrap(g, 0, 0.012), m, inner);
    // the bib's straps over the shoulders
    const strapM = clay('#f4ecd6', { rough: 0.7, warm: 0.02 });
    for (const s of [-1, 1]) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 10; i++) {
        const y = lerp(0.99, 1.05, i / 10);
        pts.push(surf(s * lerp(0.32, 0.55, i / 10), y, 0.012));
      }
      void pts;
    }
    const tie = new THREE.LatheGeometry([new THREE.Vector2(bodyR(0.69) + 0.004, 0.69), new THREE.Vector2(bodyR(0.69) + 0.018, 0.69), new THREE.Vector2(bodyR(0.73) + 0.018, 0.73), new THREE.Vector2(bodyR(0.73) + 0.004, 0.73)], 128);
    this.add(tie, strapM, inner);
    const pocket = anchor(0, 0.6, 0.02);
    inner.add(pocket);
    const pk = this.add(new RoundedBoxGeometry(0.16, 0.1, 0.02, 6, 0.008), clay(stripe, { rough: 0.6, warm: 0.04 }), pocket);
    void pk;
  }
  /** the little girl's hair bow, on top of the head to one side */
  private bow(inner: THREE.Object3D, col: string) {
    const m = clay(col, { rough: 0.5, sheen: 0.4, coat: 0.25, bump: 0.15, warm: 0.06 });
    const a = anchor(-0.55, 1.4, 0.01);
    inner.add(a);
    const g = new THREE.Group();
    g.rotation.z = 0.35;
    a.add(g);
    for (const s of [-1, 1]) {
      const loop = this.add(new THREE.SphereGeometry(1, 96, 48), m, g);
      loop.scale.set(0.085, 0.06, 0.035);
      loop.position.set(s * 0.075, 0, 0.02);
      loop.rotation.z = s * 0.35;
    }
    const knot = this.add(new THREE.SphereGeometry(0.035, 96, 48), m, g);
    knot.position.z = 0.035;
  }
  /** a kid's cap: a dome over the crown and a short visor at the front */
  private cap(inner: THREE.Object3D, col: string) {
    const m = clay(col, { rough: 0.55, sheen: 0.4, bump: 0.3, warm: 0.05 });
    const dome = this.add(new THREE.SphereGeometry(RT + 0.022, 128, 48, 0, Math.PI * 2, 0, 0.95), m, inner);
    dome.position.y = YT;
    const visor = this.add(new RoundedBoxGeometry(0.3, 0.022, 0.2, 6, 0.01), m, inner);
    visor.position.set(0, YT + (RT + 0.02) * Math.cos(0.95) - 0.005, 0.27);
    visor.rotation.x = 0.12;
  }

  /** where a mitt is in the world (call after draw/place; the matrices are updated here) */
  hand(side: 'L' | 'R', out = new THREE.Vector3()) {
    this.root.updateMatrixWorld(true);
    return this.arm[side].mitt.getWorldPosition(out);
  }

  // ------------------------------------------------ placing and posing
  /** feet at (x, y, z), turned yaw radians (0 faces +z) */
  place(x: number, y: number, z: number, yaw = 0) {
    this.root.visible = true;
    this.blob.visible = true;
    this.root.position.set(x, y, z);
    this.yaw = yaw;
    this.root.rotation.set(0, yaw, 0);
    this.blob.position.set(x, y + 0.004, z + 0.02);
  }
  /** turn to face a point (on the ground plane) */
  face(p: THREE.Vector3) {
    this.yaw = Math.atan2(p.x - this.root.position.x, p.z - this.root.position.z);
    this.root.rotation.y = this.yaw;
  }
  hide() {
    this.root.visible = false;
    this.blob.visible = false;
  }

  draw(p: BeanPose) {
    // ---- face
    const A = FACES[p.exprFrom ?? p.expr ?? 'neutral'];
    const B = FACES[p.expr ?? 'neutral'];
    const k = p.exprFrom ? p.exprK ?? 1 : 1;
    const L = (a: number, b: number) => lerp(a, b, k);
    const rest = this.spec.restMouth ?? 'smile';
    const mouthOf = (e: BeanExpr | undefined, f: FaceRig) => ((e ?? 'neutral') === 'neutral' ? rest : f.mouth);
    let mouth: BeanMouth = p.mouth ?? (k < 0.5 ? mouthOf(p.exprFrom ?? p.expr, A) : mouthOf(p.expr, B));
    const talk = p.talk ?? 0;
    if (talk > 0.5 && mouth !== 'o') mouth = 'o';
    for (const [name, o] of Object.entries(this.mouths)) o.visible = name === mouth;
    const mo = this.mouths[mouth];
    mo.scale.set(1, mouth === 'o' && talk > 0 ? 0.6 + 0.6 * talk : 1, 1);
    this.mouthAnchor.position.copy(surf(L(A.mouthX, B.mouthX) / bodyR(1.075), 1.075, 0));
    const look = p.look ?? [0, 0];
    const blink = p.blink ?? 0;
    const lid = Math.min(1, L(A.lid, B.lid) + blink * (1 - L(A.lid, B.lid)));
    const slant = L(A.lidSlant, B.lidSlant);
    const es = L(A.eyeScale, B.eyeScale);
    const ps = L(A.pupil, B.pupil);
    for (const e of this.eyes) {
      e.ball.scale.setScalar(es);
      e.lidPivot.scale.setScalar(es);
      // pupils: yaw/pitch of the ball (the lid stays)
      e.ball.rotation.set(-look[1] * 0.42, look[0] * 0.5, 0);
      // the pupil cap shrinks in x/y; push it out in z so its rim never sinks into the eyeball (z-fighting)
      const sn = Math.sin(PUPIL_TH) * 1.012;
      const cs = Math.cos(PUPIL_TH) * 1.012;
      e.pupil.scale.set(ps, ps, ps < 1 ? Math.max(1, Math.sqrt(1.0006 - ps * ps * sn * sn) / cs) : 1);
      // the lid: -pi/2 tucked behind (open), 0 half over, pi/2 shut; slanted about the view axis
      const ang = lerp(-Math.PI / 2 - 0.05, Math.PI / 2 + 0.02, lid * 0.92 + (lid >= 0.999 ? 0.08 : 0));
      // lid slant: inner corner is toward the face centre; e.side -1 is the screen-left eye (inner = +x)
      e.lidPivot.rotation.set(0, 0, 0);
      e.lidPivot.rotateZ(e.side * slant);
      e.lidPivot.rotateX(ang);
      // the lid's soft shadow follows the lid's edge, and rests at the top of the eye while the lid is tucked away
      e.shadePivot.scale.setScalar(es);
      e.shadePivot.rotation.set(0, 0, 0);
      e.shadePivot.rotateZ(e.side * slant);
      e.shadePivot.rotateX(Math.max(ang, -1.12));
      void e.lid;
    }
    for (let i = 0; i < 2; i++) {
      const b = this.brows[i];
      const raise = L(A.bRaise[i], B.bRaise[i]);
      const ang = L(A.bAngle[i], B.bAngle[i]);
      b.g.position.set(-b.side * 0.004 * Math.max(0, -ang), raise, 0);
      // + angle = inner end up; inner end of the screen-left brow (side -1) is at +x
      b.g.rotation.set(0, 0, b.side < 0 ? ang : -ang);
    }

    // ---- arms
    const armsA = ARM_POSES[p.armsFrom ?? p.arms ?? 'down'];
    const armsB = ARM_POSES[p.arms ?? 'down'];
    const ak = p.armsFrom ? p.armsK ?? 1 : 1;
    const hand = p.hand ?? 'R';
    const walk = p.walk;
    const swing = walk !== undefined ? Math.sin(walk * Math.PI * 2) : 0;
    for (const side of ['L', 'R'] as const) {
      // 'point' and 'wave' use the pointing hand; the other arm rests
      const pick = (P: { R: ArmAngles; L: ArmAngles }, name: BeanArms) => (name === 'point' || name === 'wave' || name === 'hold' ? (side === hand ? P.R : P.L) : P[side]);
      const a = pick(armsA, p.armsFrom ?? p.arms ?? 'down');
      const b = pick(armsB, p.arms ?? 'down');
      let [ab, fw, tw, el] = a.map((v, i) => lerp(v, b[i], ak)) as ArmAngles;
      if ((p.arms ?? 'down') === 'wave' && side === hand) el += 0.45 * Math.sin((p.phase ?? 0) * Math.PI * 2);
      // drumming: the two arms beat in turn
      if ((p.arms ?? 'down') === 'drum') fw += 0.35 * Math.sin((p.phase ?? 0) * Math.PI * 2 + (side === 'L' ? Math.PI : 0));
      if (walk !== undefined) fw += 0.45 * swing * (side === 'L' ? 1 : -1);
      const s = side === 'L' ? 1 : -1;
      const sh = this.arm[side].sh;
      sh.rotation.set(0, 0, 0);
      sh.rotateZ(s * ab);
      sh.rotateX(-fw);
      sh.rotateY(s * tw);
      this.arm[side].el.rotation.set(-el, 0, 0);
    }

    // ---- body: squash and stretch about the feet, bob, hop, lean, walk
    const sq = p.squash ?? 1;
    const wbob = walk !== undefined ? 0.03 * Math.abs(Math.cos(walk * Math.PI * 2)) - 0.012 : 0;
    const hop = p.hop ?? 0;
    this.body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    this.body.position.y = Y0 + 0.02 + (p.bob ?? 0) + wbob + hop;
    this.body.rotation.set(p.lean ?? 0, p.turn ?? 0, p.tilt ?? 0);
    for (const [hip, s] of [[this.hipL, 1], [this.hipR, -1]] as [THREE.Group, number][]) {
      hip.position.y = 0.36 + hop;
      hip.rotation.set(walk !== undefined ? 0.5 * swing * s : hop > 0.01 ? 0.25 * s : 0, 0, 0);
    }
    this.blob.scale.set(0.95 * this.scale * (1 - hop * 0.8), 0.7 * this.scale * (1 - hop * 0.8), 1);
    // the feet's contact shadows fade as a foot leaves the ground (hop, or the swing of a walk) and slide with the foot
    this.contacts.forEach((c, i) => {
      const hip = i === 0 ? this.hipL : this.hipR;
      const lift = hop + 0.36 * (1 - Math.cos(hip.rotation.x));
      c.position.z = 0.05 + 0.36 * Math.sin(hip.rotation.x);
      c.scale.set(0.24 * (1 + lift * 3), 0.36 * (1 + lift * 3), 1);
      (c.material as THREE.MeshBasicMaterial).opacity = 0.55 * Math.max(0, 1 - lift / 0.08);
    });
    (this.blob.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - Math.min(0.7, hop * 1.5));
  }
}

// ---------------------------------------------------------------- helpers
/** a cylinder (radiusTop, radiusBottom, height, centred like THREE.CylinderGeometry) as a lathe whose top and/or
 *  bottom edge is rounded with radius e: the same silhouette, a soft bevel instead of a knife edge */
function softCylinder(rt: number, rb: number, h: number, e: number, top: boolean, bottom: boolean, seg = 128) {
  const pts: THREE.Vector2[] = [];
  const y0 = -h / 2;
  const y1 = h / 2;
  const n = 10;
  pts.push(new THREE.Vector2(1e-4, y0));
  if (bottom) {
    for (let i = 0; i <= n; i++) {
      const a = -Math.PI / 2 + (i / n) * (Math.PI / 2);
      pts.push(new THREE.Vector2(rb - e + e * Math.cos(a), y0 + e + e * Math.sin(a)));
    }
  } else pts.push(new THREE.Vector2(rb, y0));
  if (top) {
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * (Math.PI / 2);
      pts.push(new THREE.Vector2(rt - e + e * Math.cos(a), y1 - e + e * Math.sin(a)));
    }
  } else pts.push(new THREE.Vector2(rt, y1));
  pts.push(new THREE.Vector2(1e-4, y1));
  return new THREE.LatheGeometry(pts, seg);
}

let SOLE: THREE.MeshPhysicalMaterial | null = null;
/** Bible §21.2b b: every bean's shoes stand on gold soles, #e2b23a */
function soleMat() {
  if (SOLE) return SOLE;
  SOLE = clay('#e2b23a', { rough: 0.5, sheen: 0.25, bump: 0.15, coat: 0.05, warm: 0.04 });
  return SOLE;
}

/** the pupil cap's polar extent (its feathered rim's 50% point is at the old hard edge, 0.62) */
const PUPIL_TH = 0.66;

/** vertex alpha on a sphere cap (thetaStart 0): 1 inside th0, 0 at th1, smooth between */
function featherCap(g: THREE.BufferGeometry, th0: number, th1: number) {
  const p = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 4);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const th = Math.acos(THREE.MathUtils.clamp(v.y, -1, 1));
    const k = THREE.MathUtils.clamp((th1 - th) / (th1 - th0), 0, 1);
    col.set([1, 1, 1, k * k * (3 - 2 * k)], i * 4);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
}

/** vertex alpha on a sphere band from thetaStart t0 over len: a at the top edge, falling smoothly to 0 */
function fadeBand(g: THREE.BufferGeometry, t0: number, len: number, a: number) {
  const p = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 4);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const th = Math.acos(THREE.MathUtils.clamp(v.y, -1, 1));
    const k = THREE.MathUtils.clamp(1 - (th - t0) / len, 0, 1);
    // a short rise at the very edge (no hard line where the lid meets the white), then a long soft fall
    const rise = THREE.MathUtils.clamp((th - t0) / 0.06, 0, 1);
    col.set([1, 1, 1, a * Math.pow(k, 1.6) * rise], i * 4);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
}

let CORNEA: THREE.MeshPhysicalMaterial | null = null;
/** the cornea: black and additive, so it contributes nothing but the specular of the lights and the environment */
function corneaMaterial() {
  if (CORNEA) return CORNEA;
  CORNEA = new THREE.MeshPhysicalMaterial({
    color: '#000000',
    vertexColors: true,
    roughness: 0.08,
    metalness: 0,
    ior: 1.376,
    specularIntensity: 1,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 0.7,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return CORNEA;
}

let BLUSH: THREE.Texture | null = null;
/** a soft round flush: alpha 0.9 at the centre, gone at the rim */
function blushTex() {
  if (BLUSH) return BLUSH;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.6)');
  g.addColorStop(0.8, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  BLUSH = new THREE.CanvasTexture(cv);
  BLUSH.colorSpace = THREE.NoColorSpace;
  return BLUSH;
}
function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** the bean's body as one lathe (for cheap far crowd beans that share it) */
export function beanLathe() {
  const prof: THREE.Vector2[] = [];
  const N = 14;
  for (let i = 0; i <= N; i++) {
    const a = -Math.PI / 2 + (i / N) * (Math.PI / 2);
    prof.push(new THREE.Vector2(Math.max(1e-4, RB * Math.cos(a)), YB + RBV * Math.sin(a)));
  }
  for (let i = 1; i < 8; i++) {
    const y = lerp(YB, YT, i / 8);
    prof.push(new THREE.Vector2(bodyR(y), y));
  }
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * (Math.PI / 2);
    prof.push(new THREE.Vector2(Math.max(1e-4, RT * Math.cos(a)), YT + RT * Math.sin(a)));
  }
  return new THREE.LatheGeometry(prof, 40);
}

function shade(hex: string, k: number) {
  return '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
}

/** split long triangles so a wrap bends smoothly (each edge longer than max is halved, a few passes) */
function tess(g: THREE.BufferGeometry, max: number) {
  let geo = g.index ? g.toNonIndexed() : g;
  geo.deleteAttribute('normal');
  for (let pass = 0; pass < 4; pass++) {
    const p = geo.attributes.position as THREE.BufferAttribute;
    const uvA = geo.attributes.uv as THREE.BufferAttribute | undefined;
    const P: number[] = [];
    const U: number[] = [];
    let split = false;
    const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const u = [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()];
    for (let i = 0; i < p.count; i += 3) {
      for (let j = 0; j < 3; j++) {
        v[j].fromBufferAttribute(p, i + j);
        if (uvA) u[j].fromBufferAttribute(uvA, i + j);
        else u[j].set(0, 0);
      }
      const l = [v[0].distanceTo(v[1]), v[1].distanceTo(v[2]), v[2].distanceTo(v[0])];
      const m = Math.max(...l);
      if (m <= max) {
        for (let j = 0; j < 3; j++) {
          P.push(v[j].x, v[j].y, v[j].z);
          U.push(u[j].x, u[j].y);
        }
        continue;
      }
      split = true;
      const e = l.indexOf(m);
      const a = e;
      const b = (e + 1) % 3;
      const c = (e + 2) % 3;
      const mv = v[a].clone().lerp(v[b], 0.5);
      const mu = u[a].clone().lerp(u[b], 0.5);
      for (const [x, y, z] of [[a, -1, c], [-1, b, c]]) {
        for (const q of [x, y, z]) {
          const vv = q < 0 ? mv : v[q];
          const uu = q < 0 ? mu : u[q];
          P.push(vv.x, vv.y, vv.z);
          U.push(uu.x, uu.y);
        }
      }
    }
    geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    if (!split) break;
  }
  return geo;
}

let BLOB: THREE.Texture | null = null;
function blobTex() {
  if (BLOB) return BLOB;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  BLOB = new THREE.CanvasTexture(cv);
  // the material colour is black: use the gradient as alpha
  const t = BLOB;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

let TIE: THREE.Texture | null = null;
function tieTex() {
  if (TIE) return TIE;
  const S = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d')!;
  const img = c.createImageData(S, S);
  const P = S / 2; // two stripe repeats per tile: seamless on the diagonal
  const col = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const base = col('#6e1a30');
  const pink = col('#b8607e');
  const navy = col('#2e2048');
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const d = (((x + y) % P) + P) % P;
      const cc = d < P * 0.1 ? pink : d > P * 0.22 && d < P * 0.3 ? navy : base;
      const k = (y * S + x) * 4;
      img.data[k] = cc[0];
      img.data[k + 1] = cc[1];
      img.data[k + 2] = cc[2];
      img.data[k + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  TIE = t;
  return t;
}
