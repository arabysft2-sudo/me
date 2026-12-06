// Bean cast test films: the new cast (engine/beanCast.ts) on a cream studio sweep and in Wing v2's apron/hangar set.
//   BeanStills    1080x1920  frame 0 lineup (studio), 1 wide in the hangar set, 2 MCU boss angry + pilot smug
//   BeanFaces     1080x640   frames 0..11: pilot, mechanic, boss x neutral, shocked, smug, angry (expression-sheet rows)
//   BeanTurntable 1080x1920  4 s: the three turn a full circle and bounce (squash and stretch)
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { BEAN_SPECS, BeanActor, BeanExpr, BeanPose, BeanRole } from '../../engine/beanCast';
import { Sky } from '../../engine/sky';
import { FilmDef, FilmEngine } from '../../types';
import { buildWorld, MOON_DIR, World } from '../wing2/world';
import { APRON, apron, Look, skyLight } from '../wing2/looks';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
interface Cam { pos: THREE.Vector3; tgt: THREE.Vector3; fov: number }
const ROLES: ("pilot" | "mechanic" | "boss")[] = ['pilot', 'mechanic', 'boss'];

type Mode = 'studio' | 'hangar';

class Stage {
  core: Core;
  scene = new THREE.Scene();
  cast: Record<BeanRole, BeanActor>;
  hemi = new THREE.HemisphereLight();
  key = new THREE.DirectionalLight('#ffffff', 1);
  fill = new THREE.DirectionalLight('#ffffff', 0);
  /** the studio's rim (back right); in the hangar it stays off and the set's own light does the work */
  rim = new THREE.DirectionalLight('#ffffff', 0);
  /** light depth of field for close shots: the ink pass's aperture (0 = off) */
  dof = 0;
  /** ambient occlusion strength in the studio */
  ao = 0.9;
  world: World | null = null;
  sky: Sky | null = null;
  backdrop: THREE.Mesh | null = null;
  env: THREE.Texture;
  look: Look | null = null;

  constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }, readonly mode: Mode) {
    this.core = new Core(canvas, o);
    const s = this.scene;
    s.add(this.hemi, this.key, this.key.target, this.fill, this.fill.target, this.rim, this.rim.target);
    this.key.castShadow = true;
    // Bible §21.2: a 4096 shadow map, filtered soft (three r187 folded PCFSoft into PCF + radius)
    this.key.shadow.mapSize.set(4096, 4096);
    this.core.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.02;
    this.key.shadow.camera.near = 1;
    this.key.shadow.camera.far = 140;
    if (mode === 'studio') {
      const pm = new THREE.PMREMGenerator(this.core.renderer);
      this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      pm.dispose();
      this.backdrop = sweep();
      s.add(this.backdrop);
      this.hemi.color.set('#fff3e2');
      this.hemi.groundColor.set('#d6bf9c');
      this.hemi.intensity = 0.42;
      this.key.color.set('#fff0dc');
      this.key.intensity = 2.9;
      this.key.position.set(-3.2, 7, 6.5);
      this.key.target.position.set(0, 0.6, 0);
      this.key.shadow.radius = 14;
      this.key.shadow.bias = -0.00025;
      this.key.shadow.normalBias = 0.012;
      const sc = this.key.shadow.camera;
      sc.left = sc.bottom = -3.5;
      sc.right = sc.top = 3.5;
      sc.updateProjectionMatrix();
      // Bible §21.2: key (front left, high, shadows) + fill (front right, low, soft, a touch cool) + rim (behind right)
      this.fill.color.set('#eef0fb');
      this.fill.intensity = 0.5;
      this.fill.position.set(5, 2.2, 6);
      this.fill.target.position.set(0, 0.9, 0);
      this.rim.color.set('#fde6cf');
      this.rim.intensity = 1.15;
      this.rim.position.set(4, 3.2, -3.5);
      this.rim.target.position.set(0, 0.9, 0);
      s.environment = this.env;
      s.environmentIntensity = 0.3;
    } else {
      const envs = skyLight(this.core.renderer);
      this.env = envs.day;
      this.sky = new Sky();
      s.add(this.sky.mesh);
      this.sky.mat.uniforms.uMoonDir.value.copy(MOON_DIR);
      s.fog = new THREE.FogExp2('#000000', 0.01);
      this.world = buildWorld(s);
      const w = this.world;
      for (const o of [w.drill, w.torch, w.sparks, w.tipGlow, w.stamp, w.debris, w.flash, w.bag.chips, ...w.steam, ...w.w2Glint]) o.visible = false;
      w.holes.forEach((h) => (h.visible = false));
    }
    this.cast = {} as Record<BeanRole, BeanActor>;
    for (const r of Object.keys(BEAN_SPECS) as BeanRole[]) {
      const a = new BeanActor(BEAN_SPECS[r]);
      this.cast[r] = a;
      s.add(a.root, a.blob);
      a.hide();
    }
    this.core.collect(s);
  }

  setLook(look: Look, cam: Cam) {
    this.look = look;
    const s = this.scene;
    this.hemi.color.set(look.hemiSky);
    this.hemi.groundColor.set(look.hemiGround);
    this.hemi.intensity = look.hemi;
    s.environment = this.env;
    s.environmentIntensity = look.env;
    this.key.color.set(look.keyColor);
    this.key.intensity = look.key;
    const [cx, cz, half] = look.shadow;
    this.key.target.position.set(cx, 0, cz);
    this.key.position.set(cx, 0, cz).addScaledVector(look.keyDir, 60);
    this.key.shadow.radius = 2;
    const sc = this.key.shadow.camera;
    sc.left = sc.bottom = -half;
    sc.right = sc.top = half;
    sc.updateProjectionMatrix();
    const fog = s.fog as THREE.FogExp2;
    fog.color.set(look.fog);
    fog.density = look.fogDensity;
    const u = this.sky!.mat.uniforms;
    const k = look.sky;
    u.uTop.value.set(k.top);
    u.uHorizon.value.set(k.horizon);
    u.uBottom.value.set(k.bottom);
    u.uCloudCol.value.set(k.cloudCol);
    [u.uClouds.value, u.uStars.value, u.uMoon.value, u.uBands.value, u.uRanges.value] = [k.clouds, k.stars, k.moon, k.bands, 0];
    this.sky!.mesh.position.copy(cam.pos);
  }

  put(r: BeanRole, p: THREE.Vector3, yaw: number, pose: BeanPose) {
    const a = this.cast[r];
    a.place(p.x, p.y, p.z, yaw);
    a.draw(pose);
  }

  shoot(cam: Cam, grade: Partial<Grade> = {}) {
    const c = this.core.camera;
    c.fov = cam.fov;
    c.updateProjectionMatrix();
    c.position.copy(cam.pos);
    c.lookAt(cam.tgt);
    c.updateMatrixWorld();
    this.scene.updateMatrixWorld();
    this.core.begin();
    const studio = this.mode === 'studio';
    const look = this.look;
    this.core.view(this.scene, 1, {
      clear: new THREE.Color(studio ? '#efe3cc' : look!.clear),
      ink: studio ? 0 : look!.ink,
      inkFar: 60,
      bloom: studio ? 0.04 : look!.bloom,
      bloomThreshold: studio ? 1.6 : look!.bloomThreshold,
      focus: cam.pos.distanceTo(cam.tgt),
      aperture: this.dof,
      // Bible §21.2: ambient occlusion (GTAO) in the studio: arm creases, under hats, between the feet
      ao: studio ? this.ao : 0,
      aoRadius: 0.16,
    });
    const base = studio ? { exposure: 0.98, lift: 0.0, gain: 1.0, sat: 0.95, contrast: 1.02, warm: 0.0, gamma: 0.95 } : look!.grade;
    this.core.finish({ ...DEFAULT_GRADE, ...base, ...grade });
  }

  hideAll() {
    for (const r of Object.keys(this.cast) as BeanRole[]) this.cast[r].hide();
  }
}

/** a cream cyclorama: a floor that curves up into a wall, no seam */
function sweep() {
  const prof: [number, number][] = [];
  for (let z = 12; z > -2; z -= 0.5) prof.push([z, 0]);
  const R = 3.2;
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * (Math.PI / 2);
    prof.push([-2 - Math.sin(a) * R, R - Math.cos(a) * R]);
  }
  for (let y = R + 0.5; y < 16; y += 1) prof.push([-2 - R, y]);
  const xs = 2;
  const nx = 2;
  const pos: number[] = [];
  const idx: number[] = [];
  const W = 30;
  for (let j = 0; j < prof.length; j++)
    for (let i = 0; i <= nx; i++) {
      pos.push(-W / 2 + (i / nx) * W, prof[j][1], prof[j][0]);
    }
  for (let j = 0; j < prof.length - 1; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      const b = a + nx + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  void xs;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#efe0c4', roughness: 1, metalness: 0 }));
  m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------- the stills
const LINE_X: Record<string, number> = { pilot: -0.78, mechanic: 0, boss: 0.78 };

function lineup(st: Stage, t = 0, spin = false) {
  const turn = spin ? (t / 4) * Math.PI * 2 : 0;
  ROLES.forEach((r, i) => {
    const ph = t * 2 - i * 0.18; // a bounce every half second, staggered
    const c = ((ph % 1) + 1) % 1;
    let pose: BeanPose = { expr: 'neutral', look: [0, 0.05] };
    if (spin) {
      // hop on a sine, squash on landing, stretch on take-off
      const hop = Math.max(0, Math.sin(c * Math.PI * 2)) * 0.12;
      const land = Math.exp(-Math.pow((c - 0.5) / 0.08, 2)) + Math.exp(-Math.pow((c - 1.5 + 1) / 0.08, 2)) * 0;
      const squash = 1 - 0.14 * land + (c < 0.25 ? 0.07 * Math.sin((c / 0.25) * Math.PI) : 0);
      pose = { expr: c > 0.5 && c < 0.75 ? 'happy' : 'neutral', hop, squash, arms: 'up', armsFrom: 'down', armsK: 0.32 * Math.min(1, hop / 0.12), blink: Math.abs(t - 1.7 - i * 0.3) < 0.06 ? 1 : 0 };
    }
    st.put(r, V(LINE_X[r], 0, i === 1 ? -0.12 : 0), turn + (spin ? 0 : (i - 1) * -0.12), pose);
  });
}
const LINE_CAM: Cam = { pos: V(0, 1.1, 9.3), tgt: V(0, 0.9, 0), fov: 27 };

const FACE_EXPR: BeanExpr[] = ['neutral', 'shocked', 'smug', 'angry'];
const FACE_LOOK: Record<BeanExpr, [number, number]> = { neutral: [0, 0], happy: [0, 0], shocked: [0, 0.1], smug: [-0.35, -0.05], angry: [0, -0.05], worried: [0, 0] };

function faces(st: Stage, i: number) {
  const r = ROLES[Math.floor(i / 4) % 3];
  const e = FACE_EXPR[i % 4];
  st.hideAll();
  st.put(r, V(0, 0, 0), 0, { expr: e, look: FACE_LOOK[e], arms: e === 'shocked' ? 'up' : e === 'angry' ? 'hips' : 'down', tilt: e === 'smug' ? 0.05 : 0 });
  const cy = r === 'pilot' ? 1.22 : 1.2;
  st.shoot({ pos: V(0, cy + 0.02, 2.6), tgt: V(0, cy, 0), fov: 20 });
}

// the apron: where the three stand (in front of the near wing's tip, the plane and the hangar behind)
const SPOT = { pilot: V(2.55, 0, 3.75), mechanic: V(3.45, 0, 3.2), boss: V(4.35, 0, 3.8) };
const SCENE_GRADE: Partial<Grade> = { sat: 1.08 };

function wide(st: Stage) {
  const cam: Cam = { pos: V(3.1, 1.3, 12.6), tgt: V(3.45, 3.0, -4), fov: 46 };
  st.setLook(apron(3.5, 2, 8), cam);
  st.put('pilot', SPOT.pilot, 0.35, { expr: 'smug', look: [0.45, 0], arms: 'hips', tilt: 0.04 });
  st.put('mechanic', SPOT.mechanic, 0.1, { expr: 'neutral', look: [0, 0.1], arms: 'down' });
  st.put('boss', SPOT.boss, -0.35, { expr: 'angry', look: [-0.45, 0], arms: 'point', hand: 'R' });
  st.shoot(cam, SCENE_GRADE);
}

function mcu(st: Stage) {
  const boss = V(5.1, 0, 4.5);
  const pilot = V(3.8, 0, 1.9);
  const cam: Cam = { pos: V(5.45, 1.33, 7.3), tgt: V(4.95, 1.12, 3.6), fov: 33 };
  st.setLook(apron(4.3, 3.2, 5), cam);
  st.hideAll();
  st.put('boss', boss, -0.42, { expr: 'angry', look: [0.05, 0], arms: 'point', hand: 'R', lean: 0.05 });
  st.put('pilot', pilot, 0.5, { expr: 'smug', look: [0.55, 0.05], arms: 'hips', tilt: -0.05 });
  st.shoot(cam, SCENE_GRADE);
}

// ---------------------------------------------------------------- the films
function engine(mode: Mode, draw: (st: Stage, t: number, frame: number) => void, ss = 1) {
  return (canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }): FilmEngine => {
    // ss: supersampling for the stills (render at ss x and the final pass box-filters down)
    const st = new Stage(canvas, { ...o, scale: o.scale * ss }, mode);
    return {
      frame: (t, fps) => draw(st, t, Math.round(t * fps)),
      dispose: () => st.core.dispose(),
    };
  };
}

export const beanStills: FilmDef = {
  id: 'BeanStills',
  duration: 1 / 30,
  words: [],
  create: engine('studio', (st) => {
    lineup(st);
    st.shoot(LINE_CAM);
  }, 2),
};
export const beanScene: FilmDef = {
  id: 'BeanScene',
  duration: 2 / 30,
  words: [],
  create: engine('hangar', (st, _t, f) => (f === 0 ? wide(st) : mcu(st))),
};
export const beanFaces: FilmDef = {
  id: 'BeanFaces',
  duration: 12 / 30,
  words: [],
  size: [1080, 640],
  create: engine('studio', (st, _t, f) => faces(st, f), 2),
};
export const beanTurntable: FilmDef = {
  id: 'BeanTurntable',
  duration: 4,
  words: [],
  create: engine('studio', (st, t) => {
    lineup(st, t, true);
    st.shoot(LINE_CAM);
  }),
};
// BeanCastSheet 720x1080, frames 0..N-1: every role in BEAN_SPECS alone on the studio sweep, 3/4 front, its resting
// face (the order is CAST_SHEET); montage the frames into one labelled sheet with ImageMagick.
export const CAST_SHEET: BeanRole[] = ['pilot', 'mechanic', 'boss', 'salesman', 'baker', 'grocer', 'girl', 'townA', 'townB', 'townC', 'townD', 'kidA', 'kidB', 'kidC'];
export const beanCastSheet: FilmDef = {
  id: 'BeanCastSheet',
  duration: CAST_SHEET.length / 30,
  words: [],
  size: [720, 1080],
  create: engine('studio', (st, _t, f) => {
    const r = CAST_SHEET[Math.min(f, CAST_SHEET.length - 1)];
    st.hideAll();
    const smug = r === 'salesman';
    st.put(r, V(0, 0, 0), 0.32, { expr: smug ? 'smug' : 'neutral', look: [0.15, 0.05], arms: smug ? 'hips' : 'down', blink: 0 });
    const k = BEAN_SPECS[r].scale ?? 1;
    st.shoot({ pos: V(0, 0.95 * k + 0.05, 6.2 * Math.max(k, 0.8)), tgt: V(0, 0.82 * k, 0), fov: 24 });
  }, 2),
};
// BeanHero 1080x1350, frames 0..5: close shots of the silence leads for render-quality review (Bible §21.2):
//   0 salesman MCU, 1 baker MCU, 2 salesman ECU, 3 baker ECU (light depth of field), 4 salesman back 3/4, 5 baker back 3/4
const HERO: { r: BeanRole; pose: BeanPose; yaw: number; ecu: boolean; back?: boolean }[] = [
  { r: 'salesman', pose: { expr: 'smug', look: [0.15, 0.05], arms: 'hips' }, yaw: 0.3, ecu: false },
  { r: 'baker', pose: { expr: 'happy', look: [0.1, 0.05], arms: 'down' }, yaw: -0.3, ecu: false },
  { r: 'salesman', pose: { expr: 'smug', look: [0.15, 0.05], arms: 'hips' }, yaw: 0.3, ecu: true },
  { r: 'baker', pose: { expr: 'happy', look: [0.1, 0.05], arms: 'down' }, yaw: -0.3, ecu: true },
  { r: 'salesman', pose: { expr: 'neutral', arms: 'down' }, yaw: Math.PI + 0.45, ecu: false, back: true },
  { r: 'baker', pose: { expr: 'neutral', arms: 'down' }, yaw: Math.PI - 0.45, ecu: false, back: true },
];
export const beanHero: FilmDef = {
  id: 'BeanHero',
  duration: HERO.length / 30,
  words: [],
  size: [1080, 1350],
  create: engine('studio', (st, _t, f) => {
    const h = HERO[Math.min(f, HERO.length - 1)];
    st.hideAll();
    st.put(h.r, V(0, 0, 0), h.yaw, { blink: 0, ...h.pose });
    const k = BEAN_SPECS[h.r].scale ?? 1;
    (st as unknown as { dof: number }).dof = h.ecu ? 0.45 : 0;
    if (h.ecu) st.shoot({ pos: V(0, 1.22 * k, 1.95 * k), tgt: V(0, 1.17 * k, 0), fov: 20 });
    else if (h.back) st.shoot({ pos: V(0, 1.0 * k, 5.6 * k), tgt: V(0, 0.95 * k, 0), fov: 24 });
    else st.shoot({ pos: V(0, 1.38 * k, 3.5 * k), tgt: V(0, 1.3 * k, 0), fov: 24 });
  }, 2),
};

void APRON;
