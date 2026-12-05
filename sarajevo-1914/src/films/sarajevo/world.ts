// Sarajevo, 28 June 1914: our own sets, built for this film (no set, prop or layout of the reference's or of the kit's
// worked example). One scene, several places far apart (the camera's far plane is 600 m, so no place sees another):
//   the city at the origin: the Appel quay along the river Miljacka (river to the south, -z), the Latin Bridge, the
//     corner of Franz Joseph street (running north, +z) with Schiller's delicatessen, hills with red roofs and minarets;
//   the hospital at x = -1500 (outside) and its ward at x = -1500, z = 220 (inside);
//   the study at x = +1500: the map table of Europe, the wall calendar, the crown on its cushion, the newspaper;
//   the conspirators' room at z = +1500 (a dark room, one candle);
//   the war at z = -1500: trenches, mud, smoke; and the field of crosses at x = -1500, z = -1500.
// Units are metres, y is up.
import * as THREE from 'three';
import { boxUVs, canvasTexture, paint, planeUVs } from '../../engine/paint';
import { PuffSystem, Puff } from '../../engine/vfx';
import { Flames } from '../../engine/fx2';
import { rng } from '../../engine/util';

const R = rng(1914);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- the spots the shots use
/** Towards the sun: high, from the south-west, so the quay fronts (facing the river, -z) and Schiller's shop front
 *  (facing the street, -x) are both in sun. */
export const SUN_DIR = V(-0.42, 0.78, -0.47).normalize();
export const MOON_DIR = V(0.35, 0.55, -0.76).normalize();
export const MOON_SKY = V(-0.285, 0.31, -0.905).normalize();
/** the quay: the river's north wall at z = -6, the house fronts at z = 8.5 */
export const QUAY = { river: -6, front: 8.5, lane: 1.2 };
/** Franz Joseph street runs north from the quay between x = -4 and 4 */
export const STREET = { x0: -4, x1: 4 };
/** the Latin Bridge's centre line */
export const BRIDGE_X = -11;
/** where the car stops in Franz Joseph street, in front of Schiller's */
export const STOP = V(0.6, 0, 13.2);
/** where Princip stands, on the pavement in front of the shop window, about two metres from the car */
export const PRINCIP = V(3.05, 0, 13.6);
/** the bomb: the thrower at the river wall, the car passing at x = 40 */
export const THROWER = V(40.6, 0, -5.0);
export const BOMB_HIT = V(43.6, 0.3, 1.6); // where the bomb lands behind the car and goes off
/** other places */
export const HOSPITAL = V(-1500, 0, 0);
export const WARD = V(-1500, 0, 220);
export const STUDY = V(1500, 0, 0);
export const MAP_C = V(1500, 0.92, 0); // the map's centre, on the table top
export const CROWN = V(1503.6, 1.12, -2.2);
export const CALENDAR = V(1501.0, 1.9, -3.38);
export const PAPER = V(1499.2, 0.93, 1.25);
export const DEN = V(0, 0, 1500);
export const WAR = V(0, 0, -1500);
export const CROSSES = V(-1500, 0, -1500);

/** lon/lat to the map table (x east, -z north), 4.2 m across */
export function mapXY(lon: number, lat: number) {
  const k = 0.108;
  return V(MAP_C.x + (lon - 16) * 0.67 * k, MAP_C.y, MAP_C.z - (lat - 52) * k);
}
export const SARAJEVO_LL: [number, number] = [18.41, 43.86];

// ---------------------------------------------------------------- helpers
function mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], parent: THREE.Object3D, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
function box(w: number, h: number, d: number, m: THREE.Material | THREE.Material[], parent: THREE.Object3D, x: number, y: number, z: number, shadow = true) {
  const g = new THREE.BoxGeometry(w, h, d);
  boxUVs(g, w, h, d, R);
  return mesh(g, m, parent, x, y, z, shadow);
}
const matCache = new Map<string, THREE.MeshStandardMaterial>();
function flat(color: string, rough = 0.75, metal = 0, emissive?: string) {
  const k = `${color}|${rough}|${metal}|${emissive}`;
  let m = matCache.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    if (emissive) {
      m.emissive.set(emissive);
      m.emissiveIntensity = 1;
    }
    matCache.set(k, m);
  }
  return m;
}
/** a plane lying flat (face up) with UVs in metres */
function ground(w: number, d: number, m: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number) {
  const g = new THREE.PlaneGeometry(w, d);
  planeUVs(g, w, d);
  g.rotateX(-Math.PI / 2);
  return mesh(g, m, parent, x, y, z, false);
}

/** Instanced boxes: windows, roof houses, crosses. add() a box, build() once at the end. */
class Batch {
  private ms: THREE.Matrix4[] = [];
  private cs: THREE.Color[] = [];
  constructor(private geo: THREE.BufferGeometry, private mat: THREE.Material, private shadow = true) {}
  add(x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, ry = 0, color?: string, rx = 0, rz = 0) {
    const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));
    this.ms.push(m);
    this.cs.push(new THREE.Color(color ?? '#ffffff'));
  }
  build(parent: THREE.Object3D) {
    if (!this.ms.length) return null;
    const im = new THREE.InstancedMesh(this.geo, this.mat, this.ms.length);
    this.ms.forEach((m, i) => {
      im.setMatrixAt(i, m);
      im.setColorAt(i, this.cs[i]);
    });
    im.castShadow = this.shadow;
    im.receiveShadow = true;
    im.computeBoundingSphere();
    parent.add(im);
    return im;
  }
}

const unitBox = new THREE.BoxGeometry(1, 1, 1);

// ---------------------------------------------------------------- textures
function waterTex() {
  return canvasTexture(
    512,
    512,
    (c) => {
      c.fillStyle = '#3aa6c4';
      c.fillRect(0, 0, 512, 512);
      const r = rng(5);
      for (let i = 0; i < 160; i++) {
        const x = r() * 512;
        const y = r() * 512;
        const w = 20 + r() * 50;
        c.strokeStyle = r() < 0.6 ? 'rgba(220,250,255,0.55)' : 'rgba(20,90,120,0.35)';
        c.lineWidth = 3 + r() * 3;
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + w / 2, y - 6, x + w, y);
        c.stroke();
      }
    },
    [8, 8],
  );
}

function signTex(text: string, sub: string, bg: string, fg: string, w = 1024, h = 256, font = 'Inter') {
  return canvasTexture(w, h, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = fg;
    c.lineWidth = 10;
    c.strokeRect(14, 14, w - 28, h - 28);
    c.fillStyle = fg;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `900 ${Math.round(h * (sub ? 0.42 : 0.55))}px ${font}`;
    c.fillText(text, w / 2, sub ? h * 0.4 : h * 0.52);
    if (sub) {
      c.font = `700 ${Math.round(h * 0.2)}px ${font}`;
      c.fillText(sub, w / 2, h * 0.77);
    }
  });
}

function flagTex(kind: 'hab' | 'serb') {
  return canvasTexture(512, 320, (c) => {
    if (kind === 'hab') {
      c.fillStyle = '#141414';
      c.fillRect(0, 0, 512, 160);
      c.fillStyle = '#f4c430';
      c.fillRect(0, 160, 512, 160);
    } else {
      for (const [i, col] of ['#c8323a', '#2a4a9a', '#ffffff'].entries()) {
        c.fillStyle = col;
        c.fillRect(0, i * 107, 512, 107);
      }
    }
  });
}

// ---------------------------------------------------------------- a house front on the quay or the street
interface Win {
  frames: Batch;
  glass: Batch;
  shutters: Batch;
  awn: Batch;
}
const FACADES = ['#f2c96b', '#ef9f8a', '#f4e6c8', '#a8d4b0', '#9fc6e8', '#f7b9c4', '#e9d48a', '#f0a868'];
/** A house in local coordinates (front at z = 0 facing +z, w wide, d deep, h to the cornice), placed by the group. */
function house(parent: THREE.Object3D, w: number, h: number, d: number, color: string, wins: Win, at: THREE.Vector3, ry: number, shop = true, roof = '#c8553e') {
  const g = new THREE.Group();
  g.position.copy(at);
  g.rotation.y = ry;
  parent.add(g);
  const wall = flat(color, 0.85); // clean painted plaster (the kit's plaster has brick patches: too dirty for this town) // one material per colour: every new seed is two more 1024 px sheets in GPU memory
  box(w, h, d, wall, g, 0, h / 2, -d / 2);
  // cornice and a band over the ground floor
  const trim = flat('#fbf6ea', 0.7);
  box(w + 0.4, 0.45, 0.6, trim, g, 0, h - 0.1, 0.1);
  box(w + 0.1, 0.22, 0.3, trim, g, 0, 4.0, 0.05);
  // the roof: a hipped roof of red tiles
  const rh = 2.2 + R() * 1.2;
  const cone = new THREE.ConeGeometry(1, 1, 4, 1);
  cone.rotateY(Math.PI / 4);
  const uv = cone.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * 0.7, uv.getY(i) * rh * 1.2);
  const rm = mesh(cone, paint('tiles', { base: '#d87a5e', seed: 9, grime: 0, tint: roof }), g, 0, h + rh / 2 + 0.1, -d / 2);
  rm.scale.set((w / 2) * 1.45, rh, (d / 2) * 1.45);
  // windows: the upper floors, every 3.1 m
  const ry0 = ry;
  const toWorld = (x: number, y: number, z: number) => V(x, y, z).applyAxisAngle(V(0, 1, 0), ry0).add(at);
  const cols = Math.max(2, Math.floor(w / 2.3));
  const step = w / cols;
  const shut = R() < 0.5 ? '#3f7a5a' : '#2f5f8a';
  for (let fy = 5.4; fy < h - 1.2; fy += 3.1)
    for (let i = 0; i < cols; i++) {
      const x = -w / 2 + step * (i + 0.5);
      const p = toWorld(x, fy, 0.06);
      const pg = toWorld(x, fy, 0.02);
      wins.frames.add(p.x, p.y, p.z, 1.15, 1.85, 0.14, ry0, '#fffaf0');
      wins.glass.add(pg.x, pg.y, pg.z + 0, 0.9, 1.6, 0.16, ry0);
      for (const sx of [-1, 1]) {
        const q = toWorld(x + sx * 0.86, fy, 0.08);
        wins.shutters.add(q.x, q.y, q.z, 0.5, 1.8, 0.08, ry0, shut);
      }
      const k = toWorld(x, fy + 1.1, 0.12);
      wins.frames.add(k.x, k.y, k.z, 1.4, 0.16, 0.28, ry0, '#fffaf0');
    }
  // ground floor: shop windows under striped awnings, or plain windows
  for (let i = 0; i < cols; i++) {
    const x = -w / 2 + step * (i + 0.5);
    if (shop) {
      const p = toWorld(x, 1.75, 0.04);
      wins.frames.add(p.x, p.y, p.z, step * 0.78, 2.5, 0.12, ry0, '#3a2a22');
      const q = toWorld(x, 1.75, 0.02);
      wins.glass.add(q.x, q.y, q.z, step * 0.66, 2.2, 0.16, ry0);
      const a = toWorld(x, 3.25, 0.55);
      wins.awn.add(a.x, a.y, a.z, step * 0.84, 0.08, 1.1, ry0, ['#d8413a', '#2f7fc1', '#f2b33c', '#3f9a5a'][Math.floor(R() * 4)], 0.35);
    } else {
      const p = toWorld(x, 2.0, 0.06);
      wins.frames.add(p.x, p.y, p.z, 1.15, 1.85, 0.14, ry0, '#fffaf0');
      wins.glass.add(p.x, p.y, p.z - 0.01, 0.9, 1.6, 0.16, ry0);
    }
  }
  return g;
}

// ---------------------------------------------------------------- the car: an open touring car, right-hand drive
export interface Car {
  group: THREE.Group;
  wheels: THREE.Group[];
  steer: THREE.Group;
  /** seat spots in the car's own frame (forward +x, right +z) */
  seat: { driver: THREE.Vector3; ff: THREE.Vector3; sophie: THREE.Vector3; front2: THREE.Vector3 };
  set(p: THREE.Vector3, yaw: number, roll: number, steerA?: number): void;
  /** a seat in the world, at the car's current place */
  at(local: THREE.Vector3): THREE.Vector3;
}
function buildCar(scene: THREE.Scene): Car {
  const g = new THREE.Group();
  scene.add(g);
  const body = flat('#1f5a44', 0.35, 0.15);
  const black = flat('#16161a', 0.4, 0.2);
  const brass = flat('#e2b550', 0.3, 0.8);
  const leather = flat('#a8322e', 0.6);
  const chrome = flat('#d8dde2', 0.2, 0.9);
  // the tub and the bonnet
  box(3.3, 0.62, 1.6, body, g, -0.45, 0.86, 0);
  box(1.2, 0.5, 1.15, body, g, 1.7, 1.0, 0);
  box(0.12, 0.62, 1.0, brass, g, 2.32, 1.02, 0); // the radiator
  box(0.06, 0.5, 0.86, black, g, 2.39, 1.02, 0);
  // sides up round the seats: lower in front, higher at the back
  box(1.1, 0.32, 0.1, body, g, 0.45, 1.3, 0.78);
  box(1.1, 0.32, 0.1, body, g, 0.45, 1.3, -0.78);
  box(1.5, 0.42, 0.1, body, g, -1.15, 1.35, 0.78);
  box(1.5, 0.42, 0.1, body, g, -1.15, 1.35, -0.78);
  box(0.1, 0.42, 1.6, body, g, -1.92, 1.35, 0);
  // brass trim along the top edge
  box(3.1, 0.05, 0.05, brass, g, -0.45, 1.57, 0.82);
  box(3.1, 0.05, 0.05, brass, g, -0.45, 1.57, -0.82);
  // seats: front bench, raised back bench
  box(0.55, 0.22, 1.4, leather, g, 0.35, 1.1, 0);
  box(0.14, 0.55, 1.4, leather, g, 0.05, 1.35, 0);
  box(0.7, 0.24, 1.45, leather, g, -1.2, 1.17, 0);
  box(0.16, 0.6, 1.45, leather, g, -1.62, 1.45, 0);
  // the folded hood behind
  const hood = new THREE.CylinderGeometry(0.22, 0.22, 1.55, 16);
  hood.rotateX(Math.PI / 2);
  mesh(hood, black, g, -2.05, 1.62, 0);
  // the windscreen
  box(0.05, 0.05, 1.5, brass, g, 0.85, 1.85, 0);
  box(0.05, 0.42, 0.05, brass, g, 0.85, 1.62, 0.74);
  box(0.05, 0.42, 0.05, brass, g, 0.85, 1.62, -0.74);
  const glassM = new THREE.MeshStandardMaterial({ color: '#cfe8f4', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.25, depthWrite: false });
  box(0.02, 0.4, 1.45, glassM, g, 0.85, 1.63, 0, false);
  // mudguards and running boards
  for (const z of [0.86, -0.86]) {
    box(3.0, 0.06, 0.32, black, g, 0.0, 0.48, z);
    for (const x of [1.55, -1.45]) {
      const mg = new THREE.CylinderGeometry(0.56, 0.56, 0.3, 20, 1, true, -Math.PI / 2, Math.PI);
      mg.rotateX(Math.PI / 2);
      mesh(mg, black, g, x, 0.48, z);
    }
  }
  // lamps
  for (const z of [0.5, -0.5]) {
    const l = new THREE.CylinderGeometry(0.13, 0.11, 0.2, 16);
    l.rotateZ(Math.PI / 2);
    mesh(l, brass, g, 2.35, 1.38, z);
    const lens = new THREE.CircleGeometry(0.11, 16);
    lens.rotateY(Math.PI / 2);
    mesh(lens, flat('#fff6d8', 0.1, 0, '#ffe8a8'), g, 2.46, 1.38, z, false);
  }
  // pennants on the front mudguards: black and yellow
  const pen = flagTex('hab');
  for (const z of [0.86, -0.86]) {
    box(0.025, 0.55, 0.025, chrome, g, 1.95, 0.8, z);
    const pg = new THREE.PlaneGeometry(0.34, 0.22);
    pg.translate(-0.17, 0, 0);
    mesh(pg, new THREE.MeshStandardMaterial({ map: pen, side: THREE.DoubleSide, roughness: 0.8 }), g, 1.95, 0.98, z, false);
  }
  // wheels: a tyre, spokes, a brass hub
  const wheels: THREE.Group[] = [];
  for (const [x, z] of [[1.55, 0.86], [1.55, -0.86], [-1.45, 0.86], [-1.45, -0.86]]) {
    const w = new THREE.Group();
    w.position.set(x, 0.46, z);
    g.add(w);
    const tyre = new THREE.TorusGeometry(0.38, 0.08, 10, 28);
    mesh(tyre, black, w);
    for (let i = 0; i < 10; i++) {
      const s = box(0.035, 0.7, 0.03, flat('#e8dcc0', 0.6), w, 0, 0, 0);
      s.rotation.z = (i / 10) * Math.PI;
    }
    const hub = new THREE.CylinderGeometry(0.08, 0.08, 0.14, 12);
    hub.rotateX(Math.PI / 2);
    mesh(hub, brass, w);
    wheels.push(w);
  }
  // the steering wheel at the right-hand seat, with the driver's white gloves on its rim
  const tiltG = new THREE.Group();
  tiltG.position.set(0.68, 1.55, 0.4);
  tiltG.rotation.z = 0.9; // tipped back towards the driver
  g.add(tiltG);
  const steer = new THREE.Group(); // spins about its own x (the column)
  tiltG.add(steer);
  const rim = new THREE.TorusGeometry(0.21, 0.022, 10, 32);
  rim.rotateY(Math.PI / 2);
  mesh(rim, flat('#3a2418', 0.5), steer);
  for (let i = 0; i < 3; i++) {
    const sp = box(0.02, 0.4, 0.02, brass, steer, 0, 0, 0);
    sp.rotation.x = (i / 3) * Math.PI;
  }
  const glove = flat('#f8f6f0', 0.7);
  for (const a of [0.6, Math.PI - 0.6]) {
    const gl = new THREE.SphereGeometry(0.055, 12, 8);
    const gm = mesh(gl, glove, steer, 0, Math.sin(a) * 0.21, Math.cos(a) * 0.21);
    gm.scale.set(1.2, 1, 1.4);
  }
  const col = new THREE.CylinderGeometry(0.025, 0.025, 0.7, 8);
  const cm = mesh(col, black, steer, -0.0, 0, 0);
  cm.rotation.z = Math.PI / 2;
  cm.position.x = -0.35;
  const seat = { driver: V(0.32, 0.42, 0.4), front2: V(0.32, 0.42, -0.4), ff: V(-1.18, 0.5, 0.36), sophie: V(-1.18, 0.5, -0.36) };
  const car: Car = {
    group: g,
    wheels,
    steer,
    seat,
    set(p, yaw, roll, steerA = 0) {
      g.position.copy(p);
      g.rotation.set(0, yaw, 0);
      for (const w of wheels) w.rotation.z = -roll / 0.46;
      steer.rotation.x = steerA;
    },
    at(local) {
      return local.clone().applyQuaternion(g.quaternion).add(g.position);
    },
  };
  return car;
}

/** The car's route in the city: west along the quay, a right turn at the corner into Franz Joseph street, north to
 *  the stop. s = metres from x = 60. */
export function carPath(s: number): { p: THREE.Vector3; yaw: number } {
  const r = 4;
  const x0 = r + 0.6; // the turn starts here
  const L1 = 60 - x0;
  const arc = (Math.PI / 2) * r;
  const z = QUAY.lane;
  if (s <= L1) return { p: V(60 - s, 0, z), yaw: Math.PI };
  if (s <= L1 + arc) {
    const a = (s - L1) / r; // 0..pi/2
    return { p: V(x0 - Math.sin(a) * r, 0, z + r - Math.cos(a) * r), yaw: Math.PI + a };
  }
  return { p: V(x0 - r, 0, z + r + (s - L1 - arc)), yaw: Math.PI * 1.5 };
}
/** the distance along the route to the stop */
export const S_STOP = 60 - 4.6 + (Math.PI / 2) * 4 + (STOP.z - (QUAY.lane + 4));
export const S_CORNER = 60 - 4.6;

// ---------------------------------------------------------------- the world
export interface World {
  water: THREE.Texture;
  flags: { mesh: THREE.Mesh; base: Float32Array; len: number }[];
  car: Car;
  bomb: THREE.Group;
  blast: PuffSystem;
  blastGlow: THREE.Sprite;
  muzzle: THREE.Sprite;
  helmet: THREE.Group;
  countries: { name: string; mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; side: 'c' | 'a' | 'n'; base: string }[];
  mapFlames: Flames;
  mapSpark: THREE.Sprite;
  sparkLight: THREE.PointLight;
  calendarPage: THREE.Mesh;
  candle: THREE.PointLight;
  candleFlame: Flames;
  lampLight: THREE.PointLight;
  warSmoke: PuffSystem;
  warFlames: Flames;
  casings: THREE.Group;
  tape: THREE.Group;
  /** move the waves, the flags, the smoke */
  tick(t: number): void;
}

function glowSprite(color: string, size: number) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,250,230,1)');
  g.addColorStop(0.2, 'rgba(255,210,120,0.9)');
  g.addColorStop(0.55, 'rgba(255,140,40,0.25)');
  g.addColorStop(1, 'rgba(255,120,30,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  c.fillStyle = 'rgba(255,245,210,0.95)';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const L = i % 2 ? 40 : 62;
    c.beginPath();
    c.moveTo(64 + Math.cos(a + 0.12) * 8, 64 + Math.sin(a + 0.12) * 8);
    c.lineTo(64 + Math.cos(a) * L, 64 + Math.sin(a) * L);
    c.lineTo(64 + Math.cos(a - 0.12) * 8, 64 + Math.sin(a - 0.12) * 8);
    c.fill();
  }
  const m = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), color: new THREE.Color(color), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  s.layers.set(1);
  s.renderOrder = 10;
  s.visible = false;
  return s;
}

/** a burst of puffs at a point: fire first, then grey smoke climbing */
function burst(origin: THREE.Vector3, t0: number, n: number, size: number, seed: number, life = 3.2): Puff[] {
  const r = rng(seed);
  const out: Puff[] = [];
  for (let i = 0; i < n; i++) {
    const dir = V(r() - 0.5, 0.35 + r() * 0.8, r() - 0.5).normalize();
    out.push({
      birth: t0 + r() * 0.12,
      life: life * (0.7 + r() * 0.5),
      origin: origin.clone(),
      dir,
      dist: size * (0.6 + r() * 1.3),
      expand: 0.35,
      rise: 0.5 + r() * 0.6,
      buoy: 0.15,
      size: size * (0.35 + r() * 0.4),
      grow: 0.14,
      heat0: 1.0 - r() * 0.3,
      cool: 0.28 + r() * 0.2,
      spin: V(r(), r(), r()),
      shade: 0.85 + r() * 0.2,
      wind: V(0.25, 0, 0.1),
    });
  }
  return out;
}

export function buildWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);
  const wins: Win = {
    frames: new Batch(unitBox, flat('#ffffff', 0.7)),
    glass: new Batch(unitBox, new THREE.MeshStandardMaterial({ color: '#2b4a6e', roughness: 0.15, metalness: 0.3 })),
    shutters: new Batch(unitBox, flat('#ffffff', 0.7)),
    awn: new Batch(unitBox, flat('#ffffff', 0.85)),
  };
  const flags: World['flags'] = [];
  const hab = flagTex('hab');
  const addFlag = (parent: THREE.Object3D, p: THREE.Vector3, w: number, h: number, ry: number, tex = hab, vertical = false) => {
    const g = new THREE.PlaneGeometry(w, h, 16, 6);
    g.translate(w / 2, 0, 0);
    if (vertical) g.rotateZ(-Math.PI / 2);
    const m = mesh(g, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.85 }), parent, p.x, p.y, p.z, true);
    m.rotation.y = ry;
    flags.push({ mesh: m, base: Float32Array.from((g.attributes.position as THREE.BufferAttribute).array as Float32Array), len: vertical ? h : w });
    return m;
  };

  // ================================================================ THE CITY
  const city = new THREE.Group();
  root.add(city);
  const cobbles = paint('cobbles', { seed: 5, grime: 0, bump: 1.2 });
  const slabs = paint('slabs', { base: '#d9cbb4', seed: 6, grime: 0 });
  const stone = paint('stone', { base: '#efe8da', seed: 11, tint: '#d8ccb6', grime: 0.15 });
  const stoneDark = paint('stone', { base: '#efe8da', seed: 11, tint: '#b8ab96', grime: 0.3 });
  // the quay road, the side street, the pavements
  ground(320, QUAY.front - QUAY.river, cobbles, city, 0, 0, (QUAY.front + QUAY.river) / 2);
  ground(STREET.x1 - STREET.x0, 70, cobbles, city, 0, 0.0, QUAY.front + 35);
  box(320, 0.16, 1.6, slabs, city, 0, 0.08, QUAY.front - 0.8);
  for (const sx of [-1, 1]) box(1.4, 0.16, 70, slabs, city, sx * (STREET.x1 - 0.7), 0.08, QUAY.front + 35);
  // grass to the north and south, the far ground
  const grass = paint('grass', { seed: 3, grime: 0 });
  ground(600, 290, grass, city, 0, -0.05, QUAY.front + 145);
  ground(600, 280, grass, city, 0, -0.05, -34 - 140);
  // the river: a stone channel with green-blue water
  const water = waterTex();
  const waterM = new THREE.MeshStandardMaterial({ map: water, roughness: 0.5, metalness: 0.0, color: '#7ea4ae' });
  ground(600, 20, waterM, city, 0, -2.3, -16);
  box(600, 2.6, 0.6, stoneDark, city, 0, -1.2, QUAY.river - 0.3);
  box(600, 2.6, 0.6, stoneDark, city, 0, -1.2, -25.7);
  // the river wall's parapet on the quay, with a gap for the bridge
  for (const [x0, x1] of [[-160, BRIDGE_X - 2.8], [BRIDGE_X + 2.8, 160]]) box(x1 - x0, 0.85, 0.5, stone, city, (x0 + x1) / 2, 0.42, QUAY.river + 0.25);
  // the south bank: a road and low houses facing the river
  ground(600, 8, slabs, city, 0, 0.0, -30);
  // ---- the Latin Bridge: a stone bridge of three arches, humped
  {
    const sh = new THREE.Shape();
    const L0 = 5.6;
    const L1 = 26.4;
    sh.moveTo(L0, 0.25);
    sh.quadraticCurveTo((L0 + L1) / 2, 1.5, L1, 0.25);
    sh.lineTo(L1, -2.6);
    sh.lineTo(L0, -2.6);
    sh.closePath();
    for (const [c, r] of [[10.3, 2.1], [16, 2.9], [21.7, 2.1]]) {
      const h = new THREE.Path();
      h.moveTo(c - r, -2.6);
      h.lineTo(c - r, -2.0);
      h.absarc(c, -2.0 + 0, r, Math.PI, 0, true);
      h.lineTo(c + r, -2.6);
      h.closePath();
      sh.holes.push(h);
    }
    const g = new THREE.ExtrudeGeometry(sh, { depth: 5.2, bevelEnabled: false });
    g.rotateY(Math.PI / 2);
    const uvs = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uvs.count; i++) uvs.setXY(i, uvs.getX(i) * 0.33, uvs.getY(i) * 0.33);
    const b = mesh(g, paint('stone', { base: '#efe8da', seed: 11, tint: '#e6d8bc', grime: 0.2, scale: 0.6 }), city, BRIDGE_X - 2.6, 0, 0);
    b.position.z = 0;
    // parapets, following the hump
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        const z0 = -L0 - (i * (L1 - L0)) / 10;
        const z1 = -L0 - ((i + 1) * (L1 - L0)) / 10;
        const u0 = (i + 0.5) / 10;
        const y = 0.25 + 1.25 * 2 * u0 * (1 - u0) * 2 * 0.5;
        box(0.4, 0.75, Math.abs(z1 - z0) + 0.02, stone, city, BRIDGE_X + sx * 2.4, y + 0.37, (z0 + z1) / 2);
      }
    }
  }
  // ---- the houses on the quay (north side, fronts facing the river), with Franz Joseph street's gap at x -4..4
  const roofs = ['#c8553e', '#b8462f', '#d2664a'];
  let ci = 0;
  for (const [from, to, dirn] of [[STREET.x0, -170, -1], [STREET.x1 + 10.5, 170, 1]] as [number, number, number][]) {
    let x = from;
    while (Math.abs(x) < Math.abs(to)) {
      const w = 8 + R() * 6;
      const h = 10 + R() * 6;
      const cx = x + (dirn * w) / 2;
      house(city, w, h, 12, FACADES[ci++ % FACADES.length], wins, V(cx, 0, QUAY.front), Math.PI, true, roofs[ci % 3]); // front faces the river (-z)
      x += dirn * (w + 0.05);
    }
  }
  // ---- Schiller's delicatessen: the corner house east of Franz Joseph street (front on the quay, shop on the street)
  const deli = new THREE.Group();
  city.add(deli);
  {
    const w = 10.5;
    const d = 14;
    const h = 13;
    const wall = flat('#f3d36e', 0.85);
    box(w, h, d, wall, deli, STREET.x1 + w / 2, h / 2, QUAY.front + d / 2);
    box(w + 0.4, 0.45, d + 0.4, flat('#fbf6ea'), deli, STREET.x1 + w / 2, h - 0.1, QUAY.front + d / 2);
    const cone = new THREE.ConeGeometry(1, 1, 4, 1);
    cone.rotateY(Math.PI / 4);
    const uv = cone.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 8, uv.getY(i) * 3);
    const rm = mesh(cone, paint('tiles', { base: '#d87a5e', seed: 9, grime: 0, tint: '#c8553e' }), deli, STREET.x1 + w / 2, h + 1.6, QUAY.front + d / 2);
    rm.scale.set(w * 0.72, 3, d * 0.72);
    // the shop on the street side (facing -x): two big windows, a door, a green fascia with the name
    const fx = STREET.x1 - 0.02;
    const dark = flat('#2b3a2e', 0.5);
    box(0.14, 0.9, 9.5, dark, deli, fx, 3.35, QUAY.front + 6.2); // fascia
    const sign = signTex('SCHILLER', 'DELIKATESSEN', '#1f4a34', '#f4d67a', 1536, 256);
    const sg = new THREE.PlaneGeometry(8.6, 0.8);
    sg.rotateY(-Math.PI / 2);
    mesh(sg, new THREE.MeshStandardMaterial({ map: sign, roughness: 0.6 }), deli, fx - 0.09, 3.35, QUAY.front + 6.2, false);
    for (const [z, wdt] of [[QUAY.front + 3.2, 3.2], [QUAY.front + 9.8, 3.2]] as [number, number][]) {
      box(0.16, 2.5, wdt + 0.3, flat('#5a3a26', 0.6), deli, fx, 1.6, z);
      box(0.1, 2.2, wdt, new THREE.MeshStandardMaterial({ color: '#cfe4ee', roughness: 0.1, metalness: 0.2 }), deli, fx - 0.06, 1.6, z);
    }
    // what's in the windows: jars, cheeses, sausages on strings
    for (let i = 0; i < 14; i++) {
      const z = QUAY.front + 2 + (i % 7) * 0.5 + (i >= 7 ? 6.6 : 0);
      const s = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 10), flat(['#e8a840', '#c8402e', '#7aa84a'][i % 3], 0.5), deli, fx + 0.25, 0.75 + (i % 2) * 0.55, z);
      s.scale.y = 1;
    }
    box(0.12, 2.6, 1.4, flat('#5a3a26', 0.6), deli, fx, 1.3, QUAY.front + 6.5); // the door
    for (const x of [STREET.x1 + 2.6, STREET.x1 + 7.6]) {
      box(3.0, 2.5, 0.16, flat('#5a3a26', 0.6), deli, x, 1.6, QUAY.front);
      box(2.7, 2.2, 0.1, new THREE.MeshStandardMaterial({ color: '#cfe4ee', roughness: 0.1, metalness: 0.2 }), deli, x, 1.6, QUAY.front - 0.06);
      const aw = box(3.3, 0.08, 1.2, flat('#3f9a5a', 0.85), deli, x, 3.0, QUAY.front - 0.55);
      aw.rotation.x = 0.35;
    }
    // an awning over each window
    for (const z of [QUAY.front + 3.2, QUAY.front + 9.8]) {
      const a = box(1.2, 0.08, 3.5, flat('#d8413a', 0.85), deli, fx - 0.55, 3.0, z);
      a.rotation.z = -0.35;
    }
    // upper windows on both fronts
    for (let fy = 5.4; fy < h - 1.2; fy += 3.1) {
      for (let i = 0; i < 4; i++) {
        const z = QUAY.front + 1.8 + i * 3.4;
        wins.frames.add(fx - 0.04, fy, z, 0.14, 1.85, 1.15, 0, '#fffaf0');
        wins.glass.add(fx - 0.02, fy, z, 0.16, 1.6, 0.9, 0);
      }
      for (let i = 0; i < 3; i++) {
        const x = STREET.x1 + 1.8 + i * 3.4;
        wins.frames.add(x, fy, QUAY.front - 0.04, 1.15, 1.85, 0.14, 0, '#fffaf0');
        wins.glass.add(x, fy, QUAY.front - 0.02, 0.9, 1.6, 0.16, 0);
      }
    }
    // the street sign on the corner
    const st = signTex('FRANZ JOSEF STRASSE', '', '#1c3f8a', '#ffffff', 1536, 220);
    const stg = new THREE.PlaneGeometry(2.4, 0.34);
    stg.rotateY(-Math.PI / 2);
    mesh(stg, new THREE.MeshStandardMaterial({ map: st, roughness: 0.5 }), deli, fx - 0.03, 4.6, QUAY.front + 1.4, false);
    // a black and yellow flag over the shop
    addFlag(deli, V(fx - 0.1, 9.2, QUAY.front + 6.4), 1.4, 2.6, -Math.PI / 2, hab, true);
  }
  // ---- the west side of Franz Joseph street and the houses further up both sides
  {
    let z = QUAY.front;
    while (z < 70) {
      const w = 9 + R() * 4;
      house(city, w, 11 + R() * 5, 10, FACADES[ci++ % FACADES.length], wins, V(STREET.x0, 0, z + w / 2), Math.PI / 2, true, roofs[ci % 3]);
      z += w + 0.05;
    }
    z = QUAY.front + 14.05;
    while (z < 70) {
      const w = 9 + R() * 4;
      house(city, w, 11 + R() * 5, 10, FACADES[ci++ % FACADES.length], wins, V(STREET.x1, 0, z + w / 2), -Math.PI / 2, true, roofs[ci % 3]);
      z += w + 0.05;
    }
  }
  // ---- the south bank: low houses facing the river, a mosque with a dome and a minaret near the bridge
  {
    let x = -170;
    while (x < 170) {
      const w = 7 + R() * 5;
      if (Math.abs(x + w / 2 - (BRIDGE_X - 14)) > 8) house(city, w, 7 + R() * 4, 9, FACADES[ci++ % FACADES.length], wins, V(x + w / 2, 0, -34), 0, false, roofs[ci % 3]); // front faces the river (+z)
      x += w + 0.05;
    }
    const mq = V(BRIDGE_X - 14, 0, -40);
    const white = paint('plaster', { base: '#f6f1e8', seed: 3, grime: 0.1, tint: '#f7f1e4' });
    box(10, 6, 10, white, city, mq.x, 3, mq.z);
    mesh(new THREE.SphereGeometry(4.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), flat('#6f8fa0', 0.5, 0.2), city, mq.x, 6, mq.z);
    mesh(new THREE.CylinderGeometry(0.75, 0.85, 22, 12), white, city, mq.x + 7, 11, mq.z + 2);
    box(2.1, 0.4, 2.1, white, city, mq.x + 7, 17, mq.z + 2);
    mesh(new THREE.ConeGeometry(0.85, 3.6, 12), flat('#6f8fa0', 0.5, 0.2), city, mq.x + 7, 23.8, mq.z + 2);
  }
  // ---- lamp posts and trees along the river wall
  {
    const iron = flat('#1f2a2a', 0.4, 0.5);
    for (let x = -150; x < 150; x += 16) {
      if (Math.abs(x - BRIDGE_X) < 4) continue;
      const z = QUAY.river + 0.25;
      mesh(new THREE.CylinderGeometry(0.06, 0.09, 4.2, 10), iron, city, x, 2.1, z);
      mesh(new THREE.SphereGeometry(0.22, 12, 8), flat('#fff4d0', 0.2, 0, '#fff0c0'), city, x, 4.35, z);
      mesh(new THREE.ConeGeometry(0.28, 0.3, 8), iron, city, x, 4.65, z);
      const tx = x + 8;
      if (Math.abs(tx - BRIDGE_X) < 5) continue;
      mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.2, 8), flat('#6a4a32', 0.8), city, tx, 1.6, z - 0.1);
      const crown = mesh(new THREE.IcosahedronGeometry(1.9, 1), flat(['#4f9a48', '#5aa850', '#468c40'][Math.floor(R() * 3)], 0.85), city, tx, 4.6, z - 0.1);
      crown.scale.set(1, 1.15, 1);
    }
  }
  // ---- black and yellow flags hanging from the quay houses
  for (let x = -60; x < 70; x += 11) {
    if (Math.abs(x) < 6) continue;
    addFlag(city, V(x, 9.5, QUAY.front + 0.15), 1.1, 2.4, 0, hab, true);
  }
  // ---- the hills: north behind the town, south over the river; red roofs and white minarets on their slopes
  {
    const hills: [number, number, number, number, number][] = [
      [-60, 190, 180, 60, 90],
      [120, 230, 200, 75, 110],
      [-30, -190, 220, 70, 100],
      [160, -160, 150, 50, 80],
      [-200, -120, 140, 55, 90],
    ];
    const hillM = paint('grass', { seed: 21, grime: 0, tint: '#d4e6b0' });
    const houses = new Batch(unitBox, flat('#ffffff', 0.8));
    const roofsB = new Batch(new THREE.ConeGeometry(0.75, 1, 4).rotateY(Math.PI / 4), flat('#ffffff', 0.8));
    const mins = new Batch(new THREE.CylinderGeometry(0.5, 0.55, 1, 10), flat('#fbf7ee', 0.7));
    const trees = new Batch(new THREE.ConeGeometry(1, 1, 8), flat('#ffffff', 0.85));
    for (const [cx, cz, sx, sy, sz] of hills) {
      const h = mesh(new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), hillM, city, cx, -1, cz, false);
      h.scale.set(sx, sy, sz);
      for (let i = 0; i < 140; i++) {
        const a = R() * Math.PI * 2;
        const rr = Math.sqrt(R()) * 0.85;
        const x = cx + Math.cos(a) * rr * sx;
        const z = cz + Math.sin(a) * rr * sz;
        if (z > -40 && z < 75) continue; // keep the town floor clear
        const y = -1 + sy * Math.sqrt(Math.max(0, 1 - rr * rr));
        const kind = R();
        if (kind < 0.62) {
          const s = 2.5 + R() * 2;
          houses.add(x, y + s * 0.4, z, s * 1.3, s * 0.9, s, R() * 3, ['#f7f1e4', '#f2dcb0', '#f6e6d2'][Math.floor(R() * 3)]);
          roofsB.add(x, y + s * 0.85 + s * 0.3, z, s * 1.25, s * 0.6, s * 1.0, R() * 3, ['#c8553e', '#b8462f', '#d66a4a'][Math.floor(R() * 3)]);
        } else if (kind < 0.67) {
          mins.add(x, y + 6, z, 1, 12, 1);
          trees.add(x, y + 13.2, z, 0.7, 2.5, 0.7, 0, '#6f8fa0');
        } else {
          const s = 2 + R() * 2.5;
          trees.add(x, y + s * 1.2, z, s * 0.6, s * 2.6, s * 0.6, 0, ['#3f7a3a', '#4a8a42', '#356a34'][Math.floor(R() * 3)]);
        }
      }
    }
    houses.build(city);
    roofsB.build(city);
    mins.build(city);
    trees.build(city);
  }
  wins.frames.build(city);
  wins.glass.build(city);
  wins.shutters.build(city);
  wins.awn.build(city);

  // ---- the car, the bomb, the blast, the muzzle flash, the fallen helmet, the two cases, the tape on the cobbles
  const car = buildCar(scene);
  const bomb = new THREE.Group();
  scene.add(bomb);
  mesh(new THREE.SphereGeometry(0.16, 20, 14), flat('#2a2830', 0.45, 0.4), bomb);
  mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 10), flat('#7a6a50', 0.5, 0.5), bomb, 0, 0.17, 0);
  const fuse = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(0, 0.2, 0), V(0.06, 0.32, 0), V(0.14, 0.3, 0)), 8, 0.012, 6);
  mesh(fuse, flat('#c8a060', 0.8), bomb);
  const fuseSpark = glowSprite('#ffffff', 0.35);
  fuseSpark.position.set(0.14, 0.3, 0);
  fuseSpark.visible = true;
  bomb.add(fuseSpark);
  bomb.visible = false;
  const blast = new PuffSystem(burst(BOMB_HIT.clone(), 0, 34, 1.5, 77), '#bdb6b0', 77);
  scene.add(blast.mesh);
  const blastGlow = glowSprite('#ffffff', 9);
  scene.add(blastGlow);
  const muzzle = glowSprite('#ffffff', 0.9);
  scene.add(muzzle);
  const helmet = new THREE.Group();
  scene.add(helmet);
  {
    // the general's helmet with its green feathers, as a 3D prop for the fall
    mesh(new THREE.SphereGeometry(0.15, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), flat('#24324a', 0.4, 0.2), helmet);
    const band = new THREE.CylinderGeometry(0.152, 0.152, 0.04, 20, 1, true);
    mesh(band, flat('#e8b93a', 0.3, 0.7), helmet, 0, 0.02, 0);
    const vis = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.012, 16, 1, false, -0.9, 1.8), flat('#141824', 0.4), helmet, 0.08, 0.0, 0);
    vis.rotation.y = 0;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const f = new THREE.ConeGeometry(0.03, 0.34, 6);
      f.translate(0, 0.17, 0);
      const fm = mesh(f, flat(['#2f8f45', '#43b158', '#5cc96a'][i % 3], 0.7), helmet, 0, 0.14, 0);
      fm.rotation.set(Math.cos(a) * 1.0, 0, Math.sin(a) * 1.0);
      fm.scale.set(1, 1, 0.4);
    }
  }
  helmet.visible = false;
  const casings = new THREE.Group();
  scene.add(casings);
  for (let i = 0; i < 2; i++) {
    const c = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.04, 12), flat('#e2b550', 0.25, 0.9), casings, i * 0.07, 0.012, i * 0.03);
    c.rotation.z = Math.PI / 2;
    c.rotation.y = i * 0.8;
  }
  casings.position.copy(PRINCIP).add(V(-0.45, 0.165, -0.1)); // on the pavement
  // the two metres: a dashed chalk line and a tape across the cobbles from Princip's feet to the car
  const tape = new THREE.Group();
  scene.add(tape);
  {
    const yel = flat('#f4c430', 0.6);
    const len = 2.0;
    const tg = new THREE.BoxGeometry(len, 0.01, 0.06);
    tg.translate(-len / 2, 0, 0);
    mesh(tg, yel, tape, 0, 0.02, 0, false);
    for (let i = 0; i <= 10; i++) box(0.012, 0.012, i % 5 === 0 ? 0.07 : 0.04, flat('#1a1a1a'), tape, -i * 0.2, 0.03, 0.0, false);
    const lab = canvasTexture(256, 128, (c) => {
      c.fillStyle = '#f4c430';
      c.fillRect(0, 0, 256, 128);
      c.strokeStyle = '#1a1a1a';
      c.lineWidth = 8;
      c.strokeRect(4, 4, 248, 120);
      c.fillStyle = '#1a1a1a';
      c.font = '900 84px Inter';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('2 m', 128, 68);
    });
    const lg = new THREE.PlaneGeometry(0.42, 0.21);
    lg.rotateX(-Math.PI / 2);
    const lm = mesh(lg, new THREE.MeshStandardMaterial({ map: lab, roughness: 0.6 }), tape, -1.0, 0.035, 0.18, false);
    lm.rotation.y = Math.PI; // reads the right way up from the street side
  }
  tape.position.copy(PRINCIP).add(V(-0.25, 0.16, 0));
  tape.visible = false;

  // ================================================================ THE HOSPITAL (outside) and THE WARD (inside)
  {
    const H = HOSPITAL;
    const g = new THREE.Group();
    root.add(g);
    ground(200, 200, grass, g, H.x, -0.02, H.z);
    ground(14, 40, slabs, g, H.x, 0.0, H.z + 14);
    ground(80, 8, cobbles, g, H.x, 0.01, H.z + 16);
    const white = flat('#f7f3ea', 0.85);
    const w = 30;
    const h = 12;
    box(w, h, 14, white, g, H.x, h / 2, H.z - 7);
    box(w + 0.4, 0.45, 0.6, flat('#e8e0d0'), g, H.x, h - 0.1, H.z + 0.1);
    const cone = new THREE.ConeGeometry(1, 1, 4, 1);
    cone.rotateY(Math.PI / 4);
    const rm = mesh(cone, paint('tiles', { base: '#d87a5e', seed: 9, grime: 0, tint: '#b8462f' }), g, H.x, h + 1.5, H.z - 7);
    rm.scale.set(w * 0.72, 3, 14 * 0.72);
    for (let fy = 2.2; fy < h - 1; fy += 3.3)
      for (let i = 0; i < 9; i++) {
        const x = H.x - w / 2 + 2 + i * 3.25;
        if (fy < 3 && Math.abs(x - H.x) < 2) continue;
        wins.frames.add(x, fy, H.z + 0.06, 1.15, 1.85, 0.14, 0, '#fffaf0');
        wins.glass.add(x, fy, H.z + 0.02, 0.9, 1.6, 0.16, 0);
      }
    box(3, 3.4, 0.3, flat('#4a3a2a'), g, H.x, 1.7, H.z + 0.1); // the door
    box(6, 0.3, 3, slabs, g, H.x, 0.15, H.z + 1.5); // the steps
    // a big red cross on a white disc over the door, and a red cross flag
    const rc = canvasTexture(512, 512, (c) => {
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(256, 256, 250, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#d8262e';
      c.fillRect(196, 70, 120, 372);
      c.fillRect(70, 196, 372, 120);
    });
    const rg = new THREE.CircleGeometry(1.4, 32);
    mesh(rg, new THREE.MeshStandardMaterial({ map: rc, roughness: 0.6 }), g, H.x, 5.3, H.z + 0.2, false);
    const rcFlag = canvasTexture(512, 320, (c) => {
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, 512, 320);
      c.fillStyle = '#d8262e';
      c.fillRect(206, 40, 100, 240);
      c.fillRect(136, 110, 240, 100);
    });
    mesh(new THREE.CylinderGeometry(0.06, 0.06, 6, 8), flat('#e8e8e8', 0.3, 0.7), g, H.x - 6, 3, H.z + 3);
    addFlag(g, V(H.x - 6, 5.2, H.z + 3), 2.2, 1.4, 0.3, rcFlag);
    for (const x of [-11, 11, -15, 15]) {
      mesh(new THREE.CylinderGeometry(0.2, 0.26, 3, 8), flat('#6a4a32', 0.8), g, H.x + x, 1.5, H.z + 5);
      const cr = mesh(new THREE.IcosahedronGeometry(1.8, 1), flat('#4f9a48', 0.85), g, H.x + x, 5, H.z + 5);
      cr.scale.set(0.8, 2.2, 0.8);
    }
  }
  {
    // the ward: pale green below, white above, three iron beds with white sheets, tall windows
    const Wd = WARD;
    const g = new THREE.Group();
    root.add(g);
    const lower = flat('#a8dcc0', 0.85);
    const upper = flat('#fbf8f0', 0.85);
    const floor = paint('slabs', { base: '#d9cbb4', seed: 6, grime: 0 });
    ground(14, 12, floor, g, Wd.x, 0, Wd.z);
    box(14, 1.4, 0.2, lower, g, Wd.x, 0.7, Wd.z - 6);
    box(14, 3.2, 0.2, upper, g, Wd.x, 3.0, Wd.z - 6);
    for (const sx of [-1, 1]) {
      box(0.2, 1.4, 12, lower, g, Wd.x + sx * 7, 0.7, Wd.z);
      box(0.2, 3.2, 12, upper, g, Wd.x + sx * 7, 3.0, Wd.z);
    }
    box(14, 0.2, 12, upper, g, Wd.x, 4.6, Wd.z);
    for (const x of [-4.2, 0, 4.2]) {
      box(1.6, 2.4, 0.1, new THREE.MeshStandardMaterial({ color: '#dff2ff', emissive: '#dff2ff', emissiveIntensity: 0.9 }), g, Wd.x + x, 2.7, Wd.z - 5.88, false);
      box(1.8, 0.12, 0.2, flat('#ffffff'), g, Wd.x + x, 1.45, Wd.z - 5.85);
    }
    const iron = flat('#e8ecef', 0.4, 0.4);
    const sheet = flat('#fbfbf8', 0.9);
    for (const x of [-3.6, 0.2, 4.0]) {
      box(1.0, 0.5, 2.1, sheet, g, Wd.x + x, 0.62, Wd.z - 3.8);
      box(1.05, 0.9, 0.06, iron, g, Wd.x + x, 0.75, Wd.z - 4.9);
      box(1.0, 0.18, 0.4, flat('#ffffff', 0.9), g, Wd.x + x, 0.95, Wd.z - 4.6); // the pillow
      box(1.04, 0.12, 1.5, flat('#cfe0f0', 0.9), g, Wd.x + x, 0.92, Wd.z - 3.3); // the blanket
    }
    const lamp = new THREE.PointLight('#fff2dc', 18, 14, 2);
    lamp.position.set(Wd.x, 4.0, Wd.z - 1);
    g.add(lamp);
  }

  // ================================================================ THE STUDY: the map of Europe, the calendar, the crown, the paper
  const countries: World['countries'] = [];
  let mapFlames: Flames;
  let mapSpark: THREE.Sprite;
  let sparkLight: THREE.PointLight;
  let calendarPage: THREE.Mesh;
  {
    const S = STUDY;
    const g = new THREE.Group();
    root.add(g);
    const wood = paint('wood', { base: '#c89a6a', seed: 61, tint: '#8a5a36', grime: 0 });
    const panel = paint('wood', { base: '#c89a6a', seed: 61, tint: '#a8743e', grime: 0 });
    const floor = paint('wood', { base: '#c89a6a', seed: 61, tint: '#6a4026', grime: 0, rotate: true });
    ground(16, 16, floor, g, S.x, 0, S.z);
    // walls: wood panels below, a deep red cloth above
    const red = paint('plaster', { base: '#f6f1e8', seed: 3, grime: 0, tint: '#b8403a' });
    box(16, 1.3, 0.2, panel, g, S.x, 0.65, S.z - 3.5);
    box(16, 3.4, 0.2, red, g, S.x, 3.0, S.z - 3.5);
    for (const sx of [-1, 1]) {
      box(0.2, 1.3, 12, panel, g, S.x + sx * 6, 0.65, S.z + 2.5);
      box(0.2, 3.4, 12, red, g, S.x + sx * 6, 3.0, S.z + 2.5);
    }
    box(16, 0.2, 14, flat('#f2e6d0'), g, S.x, 4.7, S.z + 2);
    box(2.2, 2.6, 0.1, new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: '#fff4dc', emissiveIntensity: 1.1 }), g, S.x - 3.6, 2.5, S.z - 3.38, false); // a window
    // the table
    box(4.8, 0.12, 4.0, wood, g, S.x, MAP_C.y - 0.07, S.z);
    for (const [x, z] of [[-2.2, -1.8], [2.2, -1.8], [-2.2, 1.8], [2.2, 1.8]]) box(0.16, MAP_C.y - 0.13, 0.16, wood, g, S.x + x, (MAP_C.y - 0.13) / 2, S.z + z);
    // the sea
    const sea = canvasTexture(1024, 1024, (c) => {
      c.fillStyle = '#5ab4d6';
      c.fillRect(0, 0, 1024, 1024);
      c.strokeStyle = 'rgba(255,255,255,0.25)';
      c.lineWidth = 3;
      for (let i = 0; i < 26; i++) {
        c.beginPath();
        for (let x = 0; x <= 1024; x += 32) c.lineTo(x, i * 40 + 10 * Math.sin(x * 0.02 + i));
        c.stroke();
      }
    });
    const seaG = new THREE.PlaneGeometry(4.5, 3.8);
    seaG.rotateX(-Math.PI / 2);
    mesh(seaG, new THREE.MeshStandardMaterial({ map: sea, roughness: 0.4 }), g, MAP_C.x, MAP_C.y + 0.001, MAP_C.z, false);
    // the countries of 1914, as raised tiles (lon, lat): drawn simple, a board-game map
    const C: [string, 'c' | 'a' | 'n', string, [number, number][]][] = [
      ['بريطانيا', 'a', '#e8a6b8', [[-5.6, 50.1], [1.4, 51.1], [1.7, 52.7], [0.2, 53.5], [-0.4, 54.5], [-1.6, 55.6], [-2, 57.6], [-3, 58.6], [-5, 58.6], [-6.2, 56.5], [-5, 55], [-3.2, 54.8], [-3.2, 53.4], [-4.6, 53.3], [-4.2, 52.2], [-5.2, 51.7], [-3.5, 51.4]]],
      ['', 'a', '#e8a6b8', [[-6, 52], [-6.2, 53.9], [-5.6, 54.6], [-7.4, 55.3], [-8.5, 54.5], [-10, 54], [-9.9, 52], [-8.5, 51.6]]],
      ['فرنسا', 'a', '#9cc4f0', [[-1.8, 43.4], [3.1, 42.5], [4.6, 43.4], [7.5, 43.8], [7, 45.9], [6, 46.4], [6.9, 47.4], [6.1, 49.4], [4.8, 50.0], [2.5, 51.1], [1.6, 50.9], [1.2, 49.9], [-1.3, 49.6], [-1.9, 48.7], [-4.7, 48.4], [-4.3, 47.8], [-2.2, 47.1], [-1.2, 46], [-1.4, 44.6]]],
      ['', 'n', '#f2e2a8', [[-9, 43.2], [-1.8, 43.4], [3.1, 42.5], [3, 41.8], [0.8, 41], [-0.3, 39.4], [0.2, 38.7], [-0.7, 37.6], [-2.1, 36.7], [-5.6, 36], [-7.4, 37.2], [-8.9, 36.9], [-8.8, 38.7], [-9.5, 39.4], [-8.8, 41.9], [-9.3, 43]]],
      ['إيطاليا', 'a', '#b8e0a0', [[7.5, 43.8], [8.8, 44.4], [10.2, 43.9], [11.3, 42.4], [12.4, 41.7], [13.8, 41.2], [15.6, 40.1], [16, 38], [16.6, 38.8], [17.2, 39.4], [16.5, 40], [18.5, 40.2], [18, 40.6], [15.9, 41.9], [14, 42.7], [12.4, 44.4], [12.4, 45.4], [13.3, 45.8], [13.6, 46.4], [12.3, 46.8], [10.5, 46.6], [9, 46.4], [7, 45.9]]],
      ['', 'a', '#b8e0a0', [[12.4, 38], [15.6, 38.3], [15.1, 36.7], [12.5, 37.6]]],
      ['', 'a', '#b8e0a0', [[8.4, 39], [9.6, 39], [9.8, 41.1], [8.2, 40.9]]],
      ['ألمانيا', 'c', '#c8c8c8', [[6.1, 49.4], [6.9, 47.4], [7.6, 47.6], [9.6, 47.5], [10.5, 47.5], [13, 47.5], [13.8, 48.8], [12.1, 50.3], [14.8, 50.9], [16.6, 50.3], [18.6, 50.0], [18.8, 51], [17.6, 52.2], [19.8, 53.1], [22.8, 54.4], [21.3, 55.7], [19.6, 54.4], [18.5, 54.7], [14.2, 53.9], [11, 54], [10, 54.8], [8.6, 55], [8.6, 53.9], [7, 53.5], [7.1, 52.2], [6, 51.8], [6.1, 50.8]]],
      ['النمسا والمجر', 'c', '#f4d36a', [[9.6, 47.5], [10.5, 46.6], [12.3, 46.8], [13.6, 46.4], [13.3, 45.8], [13.9, 44.9], [15.2, 44.3], [16, 43.5], [17.6, 42.9], [18.5, 42.4], [19.2, 43.4], [19.4, 44.2], [19.1, 44.9], [20.5, 44.8], [21.4, 44.8], [22.6, 44.6], [22.7, 45.2], [24, 45.5], [25.5, 45.5], [26.6, 46.3], [25.9, 47.6], [26.6, 48.3], [25.5, 49.8], [24, 50.6], [22.6, 50.9], [21, 50.4], [19.4, 50.3], [18.6, 50.0], [16.6, 50.3], [14.8, 50.9], [12.1, 50.3], [13.8, 48.8], [13, 47.5], [10.5, 47.5]]],
      ['صربيا', 'a', '#f29a8a', [[19.4, 44.2], [19.1, 44.9], [20.5, 44.8], [21.4, 44.8], [22.6, 44.6], [22.5, 44.0], [23, 43.3], [22.5, 42.3], [22.4, 41.3], [21, 41], [20.5, 41.8], [20.1, 42.6], [19.8, 43.2]]],
      ['', 'a', '#f29a8a', [[18.5, 42.4], [19.2, 43.4], [19.8, 43.2], [20.1, 42.6], [19.6, 41.9], [19.1, 42]]],
      ['روسيا', 'a', '#a8d8b8', [[22.8, 54.4], [21.3, 55.7], [21.2, 57], [23.5, 57.2], [24.4, 58.4], [23.5, 59.2], [28, 59.5], [30, 60], [26, 60.4], [21.4, 60.6], [21.6, 63.2], [25.4, 65.1], [24.3, 65.8], [28, 70], [31, 70], [41, 67], [45, 68], [45, 41.2], [41.5, 41.5], [37.5, 44.7], [36.6, 45.3], [33.5, 44.5], [32.5, 45.4], [33.6, 46.1], [31.6, 46.6], [30.2, 45.8], [28.2, 45.5], [28.2, 46.6], [26.6, 48.3], [25.5, 49.8], [24, 50.6], [22.6, 50.9], [21, 50.4], [19.4, 50.3], [18.8, 51], [17.6, 52.2], [19.8, 53.1]]],
      ['', 'n', '#f2c8a0', [[22.7, 45.2], [24, 45.5], [25.5, 45.5], [26.6, 46.3], [25.9, 47.6], [26.6, 48.3], [28.2, 46.6], [28.2, 45.5], [29.7, 45.2], [28.7, 44.6], [28.6, 43.7], [27.9, 44.0], [24, 43.7], [22.6, 44.2]]],
      ['', 'c', '#d8b8e8', [[22.6, 44.2], [24, 43.7], [27.9, 44.0], [28.6, 43.7], [27.9, 42.0], [26, 41.3], [26, 40.8], [24.3, 40.9], [23, 41.3], [22.4, 41.3], [22.5, 42.3], [23, 43.3], [22.5, 44.0]]],
      ['العثمانية', 'c', '#e8b880', [[26, 40.8], [26, 41.3], [27.9, 42.0], [28, 41.6], [29, 41.2], [31, 41.1], [35, 42], [41.5, 41.5], [45, 41.2], [45, 36], [36.2, 36.4], [30.5, 36.4], [28, 36.7], [26.4, 38.4], [26.2, 40.1]]],
      ['', 'n', '#c8e0f8', [[20.2, 39.6], [20.9, 40.9], [22.4, 41.3], [24.3, 40.9], [26, 40.8], [22.9, 40.6], [23.3, 39.4], [22.9, 38.3], [23.2, 36.4], [22.4, 36.4], [21.1, 37.4], [21.4, 38.3], [20.8, 38.8]]],
      ['', 'n', '#e8e0c8', [[19.1, 42], [19.6, 41.9], [20.5, 41.8], [21, 41], [20.9, 40.9], [20.2, 39.6], [19.4, 40.3], [19.5, 41.7]]],
      ['', 'a', '#f0c060', [[2.5, 51.1], [4.8, 50.0], [6.1, 49.4], [6.1, 50.8], [5.9, 51.5], [4.2, 51.4], [3.4, 51.3]]],
      ['', 'n', '#f0a060', [[3.4, 51.3], [4.2, 51.4], [5.9, 51.5], [6, 51.8], [7.1, 52.2], [7, 53.5], [5.5, 53.4], [4.7, 52.9]]],
      ['', 'n', '#e86060', [[6, 46.4], [7, 45.9], [9, 46.4], [10.5, 46.6], [9.6, 47.5], [7.6, 47.6], [6.9, 47.4]]],
      ['', 'n', '#e8a090', [[8.6, 55], [10, 54.8], [10.5, 56.5], [10.3, 57.6], [8.2, 56.8]]],
      ['', 'n', '#c0d8f0', [[5, 59], [5.3, 62], [10, 64], [14, 67], [18, 69.5], [28, 70], [24.3, 65.8], [21.4, 63.5], [17.6, 62.2], [19, 59.9], [16.6, 57], [14.3, 55.5], [12.8, 55.8], [11, 58.8], [8, 58.1]]],
      ['', 'n', '#e8d8b0', [[-12, 34], [-5.9, 35.8], [-1, 35.3], [3, 36.9], [10, 37.2], [11.1, 36.8], [10.3, 33.7], [45, 33.7], [45, 33], [-12, 33]]],
    ];
    for (const [name, side, col, pts] of C) {
      const sh = new THREE.Shape(pts.map(([lo, la]) => {
        const p = mapXY(lo, la);
        return new THREE.Vector2(p.x - MAP_C.x, -(p.z - MAP_C.z));
      }));
      const eg = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 });
      eg.rotateX(-Math.PI / 2);
      const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.7 });
      const ms = mesh(eg, m, g, MAP_C.x, MAP_C.y, MAP_C.z, true);
      // clip to the table (Russia runs off the edge): scale down nothing, the sea plane is the table's size
      countries.push({ name, mesh: ms, mat: m, side, base: col });
      if (name) {
        // the label: Arabic, Cairo, on the tile
        const cxz = pts.reduce((a, [lo, la]) => [a[0] + lo / pts.length, a[1] + la / pts.length], [0, 0]);
        let [lo, la] = cxz;
        if (name === 'روسيا') [lo, la] = [32, 54];
        if (name === 'العثمانية') [lo, la] = [33, 39];
        if (name === 'النمسا والمجر') [lo, la] = [17.5, 47.6];
        if (name === 'بريطانيا') [lo, la] = [-2, 53];
        const tex = canvasTexture(768, 192, (c) => {
          c.fillStyle = 'rgba(0,0,0,0)';
          c.clearRect(0, 0, 768, 192);
          c.font = '900 110px Cairo';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.direction = 'rtl';
          c.lineWidth = 14;
          c.strokeStyle = 'rgba(255,255,255,0.95)';
          c.strokeText(name, 384, 100);
          c.fillStyle = '#1a1414';
          c.fillText(name, 384, 100);
        });
        const lg = new THREE.PlaneGeometry(0.62, 0.155);
        lg.rotateX(-Math.PI / 2);
        const p = mapXY(lo, la);
        // a child of its tile: when the tile rises (scale.y), the label rides on top of it
        mesh(lg, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: true, alphaTest: 0.3 }), ms, p.x - MAP_C.x, 0.045, p.z - MAP_C.z, false);
      }
    }
    // Sarajevo: a red pin
    const sp = mapXY(...SARAJEVO_LL);
    mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 6), flat('#333', 0.4, 0.6), g, sp.x, MAP_C.y + 0.1, sp.z);
    mesh(new THREE.SphereGeometry(0.028, 12, 8), flat('#e02828', 0.3), g, sp.x, MAP_C.y + 0.18, sp.z);
    // the flames that spread across the map, and the spark
    const fs: { p: THREE.Vector3; w: number; h: number }[] = [];
    const fr = rng(88);
    const cities: [number, number][] = [[18.4, 43.9], [20.5, 44.8], [16.4, 48.2], [13.4, 52.5], [2.3, 48.9], [-0.1, 51.5], [37.6, 55.8], [30.3, 59.9], [12.5, 41.9], [28.9, 41.0], [23.3, 42.7], [4.4, 50.8], [19, 47.5], [26, 50], [8, 49], [3, 50], [22, 52], [14, 46], [10, 51], [35, 50], [-2, 53], [31, 47], [28, 54]];
    for (const [lo, la] of cities) {
      const p = mapXY(lo, la);
      fs.push({ p: p.add(V((fr() - 0.5) * 0.05, 0.03, (fr() - 0.5) * 0.05)), w: 0.16 + fr() * 0.08, h: 0.34 + fr() * 0.2 });
    }
    mapFlames = new Flames(fs, 9);
    g.add(mapFlames.mesh);
    mapSpark = glowSprite('#ff7a2a', 0.5); // orange: a white spark vanished against the yellow tile
    g.add(mapSpark);
    sparkLight = new THREE.PointLight('#ff9a40', 0, 6, 2);
    g.add(sparkLight);
    // the wall calendar: a block of tear-off pages on a card, "28 يونيو 1914"
    const card = canvasTexture(512, 768, (c) => {
      c.fillStyle = '#f7f1e2';
      c.fillRect(0, 0, 512, 768);
      c.fillStyle = '#b8282e';
      c.fillRect(0, 0, 512, 150);
      c.fillStyle = '#ffffff';
      c.font = '900 92px Cairo';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('يونيو', 256, 78);
      c.fillStyle = '#1a1414';
      c.font = '900 400px Inter';
      c.fillText('28', 256, 400);
      c.font = '900 110px Inter';
      c.fillStyle = '#b8282e';
      c.fillText('1914', 256, 660);
      c.strokeStyle = 'rgba(0,0,0,0.25)';
      c.lineWidth = 4;
      c.strokeRect(6, 6, 500, 756);
    });
    const cg = new THREE.PlaneGeometry(0.62, 0.93);
    calendarPage = mesh(cg, new THREE.MeshStandardMaterial({ map: card, roughness: 0.8 }), g, CALENDAR.x, CALENDAR.y, CALENDAR.z + 0.03, false);
    box(0.7, 1.05, 0.04, flat('#5a3a22'), g, CALENDAR.x, CALENDAR.y - 0.02, CALENDAR.z - 0.03);
    box(0.62, 0.9, 0.03, flat('#efe6d2'), g, CALENDAR.x, CALENDAR.y - 0.02, CALENDAR.z - 0.012); // the pages underneath
    mesh(new THREE.SphereGeometry(0.03, 8, 6), flat('#c8a040', 0.3, 0.8), g, CALENDAR.x, CALENDAR.y + 0.55, CALENDAR.z + 0.01);
    // the crown of the heir on a red cushion, on a little stand, a black-yellow flag behind
    const stand = new THREE.CylinderGeometry(0.28, 0.34, CROWN.y - 0.18, 20);
    mesh(stand, paint('stone', { base: '#efe8da', seed: 11, tint: '#e8e0d0' }), g, CROWN.x, (CROWN.y - 0.18) / 2, CROWN.z);
    const cush = box(0.62, 0.16, 0.62, flat('#b8202e', 0.6), g, CROWN.x, CROWN.y - 0.1, CROWN.z);
    cush.rotation.y = 0.4;
    for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) mesh(new THREE.SphereGeometry(0.04, 8, 6), flat('#e8b93a', 0.3, 0.7), g, CROWN.x + x * 0.98, CROWN.y - 0.1, CROWN.z + z * 0.98);
    const gold = flat('#f0c040', 0.22, 0.95);
    const cr = new THREE.Group();
    cr.position.copy(CROWN);
    g.add(cr);
    mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.09, 32, 1, true), gold, cr, 0, 0.05, 0);
    mesh(new THREE.SphereGeometry(0.135, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), flat('#a8182a', 0.7), cr, 0, 0.08, 0);
    for (let i = 0; i < 2; i++) {
      const a = mesh(new THREE.TorusGeometry(0.15, 0.013, 8, 24, Math.PI), gold, cr, 0, 0.09, 0);
      a.rotation.y = (i * Math.PI) / 2;
    }
    mesh(new THREE.SphereGeometry(0.035, 12, 8), gold, cr, 0, 0.27, 0);
    box(0.02, 0.09, 0.02, gold, cr, 0, 0.33, 0);
    box(0.06, 0.02, 0.02, gold, cr, 0, 0.34, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      mesh(new THREE.SphereGeometry(0.02, 10, 8), flat(['#e02838', '#28a050', '#2858e0', '#ffffff'][i % 4], 0.1, 0.3), cr, Math.cos(a) * 0.152, 0.05, Math.sin(a) * 0.152);
      const sp2 = mesh(new THREE.ConeGeometry(0.025, 0.07, 6), gold, cr, Math.cos(a) * 0.15, 0.12, Math.sin(a) * 0.15);
      sp2.rotation.set(Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2);
    }
    addFlag(g, V(CROWN.x - 1.2, 3.4, CROWN.z - 1.0), 2.4, 1.5, 0.1, hab);
    mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.6, 8), gold, g, CROWN.x - 1.2, 1.8, CROWN.z - 1.0);
    // the newspaper on the table's edge: war declared
    const paper = canvasTexture(1024, 768, (c) => {
      c.fillStyle = '#f2ead6';
      c.fillRect(0, 0, 1024, 768);
      c.fillStyle = '#1a1414';
      c.font = '900 60px Cairo';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('٢٨ يوليو ١٩١٤', 512, 60);
      c.fillRect(40, 100, 944, 8);
      c.font = '900 210px Cairo';
      c.fillStyle = '#b8202a';
      c.fillText('الحرب!', 512, 290);
      c.fillStyle = '#1a1414';
      c.font = '900 88px Cairo';
      c.fillText('النمسا ← صربيا', 512, 500);
      c.fillRect(40, 580, 944, 6);
      c.globalAlpha = 0.35;
      for (let y = 620; y < 740; y += 26) c.fillRect(60 + (y % 3) * 20, y, 860, 10);
      c.globalAlpha = 1;
    });
    const pg = new THREE.PlaneGeometry(1.0, 0.75);
    pg.rotateX(-Math.PI / 2);
    const pm = mesh(pg, new THREE.MeshStandardMaterial({ map: paper, roughness: 0.9 }), g, PAPER.x, PAPER.y + 0.04, PAPER.z, false);
    pm.rotation.y = 0.12;
    const lamp = new THREE.PointLight('#ffe2b0', 12, 10, 2);
    lamp.position.set(S.x, 3.6, S.z);
    g.add(lamp);
  }

  // ================================================================ THE CONSPIRATORS' ROOM (a dark room, one candle)
  let candle: THREE.PointLight;
  let candleFlame: Flames;
  {
    const D = DEN;
    const g = new THREE.Group();
    root.add(g);
    const wall = paint('plaster', { base: '#f6f1e8', seed: 3, grime: 0.5, tint: '#8a6a5a' });
    const floor = paint('wood', { base: '#c89a6a', seed: 61, tint: '#4a3020', grime: 0 });
    ground(10, 10, floor, g, D.x, 0, D.z);
    box(10, 4, 0.2, wall, g, D.x, 2, D.z - 3);
    for (const sx of [-1, 1]) box(0.2, 4, 10, wall, g, D.x + sx * 4, 2, D.z);
    box(10, 0.2, 10, wall, g, D.x, 4, D.z);
    const wood = paint('wood', { base: '#c89a6a', seed: 61, tint: '#6a4428', grime: 0 });
    box(2.2, 0.08, 1.2, wood, g, D.x, 0.9, D.z - 0.6);
    for (const [x, z] of [[-1, -1.1], [1, -1.1], [-1, -0.1], [1, -0.1]]) box(0.08, 0.86, 0.08, wood, g, D.x + x, 0.43, D.z + z);
    // on the table: two pistols and two bombs, a map of the route
    const gunM = flat('#2a2a32', 0.35, 0.6);
    for (const [x, ry] of [[-0.45, 0.3], [0.1, -0.5]]) {
      const pg = new THREE.Group();
      pg.position.set(D.x + x, 0.97, D.z - 0.55);
      pg.rotation.y = ry;
      g.add(pg);
      box(0.2, 0.04, 0.035, gunM, pg, 0.06, 0, 0);
      const grip = box(0.05, 0.035, 0.1, flat('#5a3a22', 0.6), pg, -0.04, 0, 0.04);
      grip.rotation.y = 0.3;
    }
    for (const x of [0.55, 0.75]) mesh(new THREE.SphereGeometry(0.07, 14, 10), flat('#2a2830', 0.45, 0.4), g, D.x + x, 1.01, D.z - 0.75);
    const route = canvasTexture(512, 384, (c) => {
      c.fillStyle = '#efe2c4';
      c.fillRect(0, 0, 512, 384);
      c.strokeStyle = '#5ab4d6';
      c.lineWidth = 26;
      c.beginPath();
      c.moveTo(0, 250);
      c.quadraticCurveTo(256, 230, 512, 260);
      c.stroke();
      c.strokeStyle = '#b8202a';
      c.lineWidth = 8;
      c.setLineDash([18, 12]);
      c.beginPath();
      c.moveTo(500, 200);
      c.lineTo(230, 200);
      c.lineTo(230, 40);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = '#1a1414';
      for (const [x, y] of [[420, 200], [300, 200], [230, 120]]) {
        c.beginPath();
        c.arc(x, y, 12, 0, Math.PI * 2);
        c.fill();
      }
    });
    const rg = new THREE.PlaneGeometry(0.8, 0.6);
    rg.rotateX(-Math.PI / 2);
    const rm = mesh(rg, new THREE.MeshStandardMaterial({ map: route, roughness: 0.9 }), g, D.x - 0.2, 0.945, D.z - 0.75, false);
    rm.rotation.y = -0.1;
    // the candle
    mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 12), flat('#f4ecd8', 0.8), g, D.x + 0.4, 1.05, D.z - 0.35);
    candleFlame = new Flames([{ p: V(D.x + 0.4, 1.16, D.z - 0.35), w: 0.07, h: 0.16 }], 3);
    g.add(candleFlame.mesh);
    candle = new THREE.PointLight('#ffb060', 6, 8, 2);
    candle.position.set(D.x + 0.4, 1.35, D.z - 0.35);
    g.add(candle);
  }

  // ================================================================ THE WAR: mud, trenches, wire, smoke
  let warSmoke: PuffSystem;
  let warFlames: Flames;
  {
    const Wr = WAR;
    const g = new THREE.Group();
    root.add(g);
    const mud = paint('stone', { base: '#efe8da', seed: 11, tint: '#8a6a48', grime: 0, bump: 2.2, scale: 2 });
    ground(400, 400, mud, g, Wr.x, 0, Wr.z);
    // the trench: two sandbag walls with duckboards between, running across the frame
    const bags = new Batch(new THREE.SphereGeometry(0.5, 10, 6), paint('burlap', { base: '#c8b088', seed: 82, grime: 0 }));
    const br = rng(83);
    for (const z of [Wr.z + 1.6, Wr.z - 1.6])
      for (let x = -40; x < 40; x += 0.62)
        for (let k = 0; k < 3; k++) bags.add(Wr.x + x + (k % 2) * 0.31, 0.22 + k * 0.32, z + (br() - 0.5) * 0.1, 0.62, 0.32, 0.42, (br() - 0.5) * 0.3);
    bags.build(g);
    const duck = paint('wood', { base: '#c89a6a', seed: 61, tint: '#7a5634', grime: 0, rotate: true });
    box(80, 0.06, 1.2, duck, g, Wr.x, 0.04, Wr.z);
    // barbed wire on crossed posts out front
    const post = flat('#4a3626', 0.8);
    for (let x = -30; x < 30; x += 3) {
      for (const s of [-1, 1]) {
        const p = box(0.08, 1.5, 0.08, post, g, Wr.x + x, 0.6, Wr.z - 7);
        p.rotation.z = s * 0.45;
      }
    }
    const wireC = new THREE.CatmullRomCurve3(Array.from({ length: 80 }, (_, i) => V(Wr.x - 30 + i * 0.76, 0.6 + 0.35 * Math.sin(i * 1.7), Wr.z - 7 + 0.3 * Math.cos(i * 1.7))));
    mesh(new THREE.TubeGeometry(wireC, 400, 0.012, 4), flat('#3a3a3a', 0.5, 0.5), g);
    // craters and broken trees
    for (let i = 0; i < 26; i++) {
      const x = Wr.x + (br() - 0.5) * 120;
      const z = Wr.z - 10 - br() * 80;
      const c = mesh(new THREE.TorusGeometry(1.4 + br() * 1.5, 0.35, 6, 18), mud, g, x, 0.02, z, false);
      c.rotation.x = Math.PI / 2;
      if (br() < 0.4) {
        const t = box(0.3, 3 + br() * 3, 0.3, flat('#3a2a20', 0.9), g, x + 2, 1.6, z + 1);
        t.rotation.z = (br() - 0.5) * 0.4;
      }
    }
    const pts: Puff[] = [];
    for (let i = 0; i < 6; i++) pts.push(...burst(V(Wr.x - 20 + i * 8 + br() * 4, 0, Wr.z - 18 - br() * 30), -3 + i * 0.35, 14, 3.2, 90 + i, 9));
    warSmoke = new PuffSystem(pts, '#b8aea0', 91);
    g.add(warSmoke.mesh);
    const wf: { p: THREE.Vector3; w: number; h: number }[] = [];
    for (let i = 0; i < 8; i++) wf.push({ p: V(Wr.x - 24 + i * 7, 0, Wr.z - 20 - br() * 25), w: 2 + br(), h: 3 + br() * 2 });
    warFlames = new Flames(wf, 12);
    g.add(warFlames.mesh);
  }

  // ================================================================ THE FIELD OF CROSSES, and the number
  {
    const F = CROSSES;
    const g = new THREE.Group();
    root.add(g);
    ground(500, 500, grass, g, F.x, 0, F.z);
    const crosses = new Batch(unitBox, flat('#fbfaf6', 0.7));
    const poppies = new Batch(new THREE.SphereGeometry(0.08, 6, 4), flat('#e02020', 0.6));
    const pr = rng(95);
    for (let row = 0; row < 60; row++)
      for (let col = -40; col <= 40; col++) {
        const x = F.x + col * 2.2 + (row % 2) * 1.1;
        const z = F.z - 4 - row * 2.6;
        crosses.add(x, 0.55, z, 0.12, 1.1, 0.08);
        crosses.add(x, 0.8, z, 0.6, 0.12, 0.08);
        if (pr() < 0.5) poppies.add(x + (pr() - 0.5) * 1.6, 0.12, z + 1 + pr() * 0.6);
      }
    crosses.build(g);
    poppies.build(g);
    // the stone with the number
    const num = canvasTexture(640, 960, (c) => {
      c.fillStyle = '#e8e0d0';
      c.fillRect(0, 0, 640, 960);
      c.fillStyle = '#2a2420';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '900 380px Inter';
      c.fillText('20', 320, 300);
      c.font = '900 150px Cairo';
      c.fillText('مليون', 320, 600);
      c.font = '900 80px Cairo';
      c.fillStyle = '#8a2a24';
      c.fillText('١٩١٤ - ١٩١٨', 320, 820);
    });
    const stoneM = paint('stone', { base: '#efe8da', seed: 11, tint: '#e8e0d0', grime: 0.2 });
    box(1.9, 2.8, 0.6, stoneM, g, F.x, 1.4, F.z + 0.4);
    const ng = new THREE.PlaneGeometry(1.6, 2.4);
    mesh(ng, new THREE.MeshStandardMaterial({ map: num, roughness: 0.8 }), g, F.x, 1.45, F.z + 0.71, false);
  }

  wins.frames.build(root);
  wins.glass.build(root);

  // the quay's street lamp for the night look (unused by day)
  const lampLight = new THREE.PointLight('#ffb366', 0, 0, 2);
  scene.add(lampLight);

  const world: World = {
    water,
    flags,
    car,
    bomb,
    blast,
    blastGlow,
    muzzle,
    helmet,
    countries,
    mapFlames: mapFlames!,
    mapSpark: mapSpark!,
    sparkLight: sparkLight!,
    calendarPage: calendarPage!,
    candle: candle!,
    candleFlame: candleFlame!,
    lampLight,
    warSmoke: warSmoke!,
    warFlames: warFlames!,
    casings,
    tape,
    tick(t: number) {
      water.offset.set(t * 0.03, t * 0.012);
      for (const f of flags) {
        const pos = f.mesh.geometry.attributes.position as THREE.BufferAttribute;
        const a = pos.array as Float32Array;
        for (let i = 0; i < pos.count; i++) {
          const x = f.base[i * 3];
          const y = f.base[i * 3 + 1];
          const u = Math.max(0, f.len > 0 ? (Math.abs(x) + Math.abs(y) * 0.0) / f.len : 0);
          a[i * 3 + 2] = f.base[i * 3 + 2] + Math.sin(u * 7 - t * 5.5 + y * 0.8) * 0.09 * u * f.len * 0.4;
        }
        pos.needsUpdate = true;
        f.mesh.geometry.computeVertexNormals();
      }
      for (const fl of [mapFlames, candleFlame, warFlames]) fl.mat.uniforms.uTime.value = t;
    },
  };
  return world;
}
