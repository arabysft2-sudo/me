// The Silence Seller: the sets and props. Metres; the town street runs along -z from the camera, x = 0 its centre.
//   TOWN     the painted small-town street (two rows of plaster houses, shop signs, bunting), the salesman's cart,
//            the baker's street oven, the grocer's stand, the rooster's roof, the money pile
//   YARD     (x = 60) the salesman's warehouse at night, its big door, the truck
//   ROOM     (x = -60) the girl's bedroom: bed, window in the front wall, the clock
// Everything here is built once; the film moves, shows and hides it per shot.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { canvasTexture, paint, planeUVs } from '../../engine/paint';
import { clay } from '../../engine/beanCast';
import { rng } from '../../engine/util';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const SUN_DIR = V(0.5, 0.8, 0.45).normalize();
export const MOON_DIR = V(-0.35, 0.6, 0.72).normalize();

// ---------------------------------------------------------------- the places
export const CART = V(0.5, 0, 0.6); // the cart's centre on the ground; it faces +z
export const CART_TOP = 0.98; // the counter's height
export const OVEN = V(-2.15, 0, -3.2); // the baker's street oven (dome), its mouth facing +x/+z
export const GROCER_STAND = V(2.65, 0, -1.6);
export const ROOST_HOUSE_Z = -9.5; // the rooster's house (right side)
export const ROOSTER = V(3.74, 4.43, -9.5); // on the parapet
export const PILE = V(-1.0, 0, 3.0); // the money pile
export const WIN_HOUSE_Z = -15; // the house the truck stops under (left side)
export const WIN_TARGET = V(-3.62, 3.9, -15); // its upstairs window centre (on the street face)
export const YARD = V(60, 0, 0);
export const WH_DOOR = V(60, 0, -4); // the warehouse door's centre on the ground (door faces +z)
export const ROOM = V(-60, 0, 0);
export const ROOM_WIN = V(-60, 1.55, 2.0); // the bedroom window's centre (in the front wall, facing +z)
export const CLOCK = V(-59.52, 0.98, 1.92); // the clock on the sill
export const HALF_W = 3.6; // house fronts at x = +-3.6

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
  return mesh(new THREE.BoxGeometry(w, h, d), m, parent, x, y, z, shadow);
}
function rbox(w: number, h: number, d: number, r: number, m: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number) {
  return mesh(new RoundedBoxGeometry(w, h, d, 3, r), m, parent, x, y, z);
}
const mcache = new Map<string, THREE.MeshStandardMaterial>();
export function flat(color: string, rough = 0.75, metal = 0, emissive?: string, ei = 1) {
  const k = `${color}|${rough}|${metal}|${emissive}|${ei}`;
  let m = mcache.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    if (emissive) {
      m.emissive.set(emissive);
      m.emissiveIntensity = ei;
    }
    mcache.set(k, m);
  }
  return m;
}
function texMat(tex: THREE.Texture, rough = 0.7, emissive = 0) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: rough });
  if (emissive > 0) {
    m.emissiveMap = tex;
    m.emissive.set('#ffffff');
    m.emissiveIntensity = emissive;
  }
  return m;
}
function ground(w: number, d: number, m: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number) {
  const g = new THREE.PlaneGeometry(w, d);
  planeUVs(g, w, d);
  g.rotateX(-Math.PI / 2);
  return mesh(g, m, parent, x, y, z, false);
}
/** a face-on plane (for signs), facing +z unless turned */
function plane(w: number, h: number, m: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number, ry = 0) {
  const o = mesh(new THREE.PlaneGeometry(w, h), m, parent, x, y, z, false);
  o.rotation.y = ry;
  return o;
}

/** an Arabic (or digit) sign: lines of [text, px, colour?], Cairo Black, right to left, centred */
export function signAr(lines: [string, number, string?][], bg: string, fg: string, w = 1024, h = 512, border: string | null = fg, radius = 0.08) {
  return canvasTexture(w, h, (c) => {
    c.fillStyle = bg;
    c.beginPath();
    c.roundRect(0, 0, w, h, h * radius);
    c.fill();
    if (border) {
      c.strokeStyle = border;
      c.lineWidth = Math.round(h * 0.045);
      const m = h * 0.07;
      c.beginPath();
      c.roundRect(m, m, w - 2 * m, h - 2 * m, h * 0.06);
      c.stroke();
    }
    const total = lines.reduce((s, l) => s + l[1] * 1.05, 0);
    let y = h / 2 - total / 2;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.direction = 'rtl';
    for (const [t, size, col] of lines) {
      c.font = `900 ${size}px Cairo`;
      c.fillStyle = col ?? fg;
      c.fillText(t, w / 2, y + size * 0.56);
      y += size * 1.05;
    }
  });
}

// ---------------------------------------------------------------- the jar (glass, clearly empty) and its crate
export const GLASS = new THREE.MeshPhysicalMaterial({
  color: '#e8f7ff', transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03,
  envMapIntensity: 2.2, side: THREE.DoubleSide, depthWrite: false, specularIntensity: 1,
});
const GLASS_RIM = new THREE.MeshPhysicalMaterial({ color: '#d8f2ff', transparent: true, opacity: 0.55, roughness: 0.05, clearcoat: 1, envMapIntensity: 2.5 });
let LABEL: THREE.Texture | null = null;
function labelTex() {
  if (!LABEL)
    LABEL = canvasTexture(512, 256, (c) => {
      c.fillStyle = '#fbf1d6';
      c.fillRect(0, 0, 512, 256);
      c.strokeStyle = '#6a2c7e';
      c.lineWidth = 14;
      c.strokeRect(14, 14, 484, 228);
      c.fillStyle = '#4a1a5e';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.direction = 'rtl';
      c.font = '900 118px Cairo';
      c.fillText('هدوء', 256, 132);
    });
  return LABEL;
}
/** one jar, 0.26 m tall, its foot at the origin; userData.cork is the cork (for the pop) */
export function makeJar() {
  const g = new THREE.Group();
  const prof: THREE.Vector2[] = [];
  const P: [number, number][] = [[0.0, 0.0], [0.07, 0.0], [0.085, 0.012], [0.09, 0.04], [0.09, 0.17], [0.082, 0.2], [0.06, 0.215], [0.052, 0.225], [0.052, 0.245]];
  for (const [r, y] of P) prof.push(new THREE.Vector2(r, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), GLASS);
  body.renderOrder = 5;
  body.castShadow = false;
  g.add(body);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.007, 8, 32), GLASS_RIM);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 0.245;
  g.add(lip);
  const base = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.008, 8, 32), GLASS_RIM);
  base.rotation.x = Math.PI / 2;
  base.position.y = 0.008;
  g.add(base);
  const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.05, 24), clay('#c79a5e', { rough: 0.85, bump: 1.2, warm: 0.04 }));
  cork.position.y = 0.255;
  cork.castShadow = true;
  g.add(cork);
  const lab = new THREE.Mesh(new THREE.CylinderGeometry(0.0915, 0.0915, 0.085, 32, 1, true, -0.85, 1.7), new THREE.MeshStandardMaterial({ map: labelTex(), roughness: 0.8, side: THREE.DoubleSide }));
  lab.position.y = 0.105;
  g.add(lab);
  g.userData.cork = cork;
  return g;
}
/** a low wooden tray-crate of 6 jars (3 x 2), 0.62 x 0.38, its foot at the origin */
export function makeCrate() {
  const g = new THREE.Group();
  const w = paint('wood', { base: '#b07a45', grime: 0 });
  const H = 0.09;
  box(0.62, 0.025, 0.4, w, g, 0, 0.012, 0);
  box(0.62, H, 0.025, w, g, 0, H / 2, 0.19);
  box(0.62, H, 0.025, w, g, 0, H / 2, -0.19);
  box(0.025, H, 0.4, w, g, 0.3, H / 2, 0);
  box(0.025, H, 0.4, w, g, -0.3, H / 2, 0);
  const jars: THREE.Group[] = [];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 2; j++) {
      const jr = makeJar();
      jr.position.set((i - 1) * 0.19, 0.025, (j - 0.5) * 0.185);
      g.add(jr);
      jars.push(jr);
    }
  g.userData.jars = jars;
  return g;
}

// ---------------------------------------------------------------- the town
export interface House {
  wall: THREE.MeshStandardMaterial;
  colors: [string, string]; // town A, town B
  shutters: THREE.MeshStandardMaterial;
  shutterColors: [string, string];
}
const PAL_A = ['#e86a4a', '#f2b63d', '#3fa7a0', '#e889b0', '#5b8fd8', '#f08a3c', '#9ccf5a', '#d9584f', '#f4d06a', '#7cc4e8'];
const PAL_B = ['#8ad0c4', '#e65d7c', '#f6c94c', '#6c7fe0', '#f29a5c', '#5fbf6d', '#c17ad6', '#47b4d8', '#ef7d5a', '#e9e06a'];
const SHUT_A = ['#2f7f5f', '#2c5fa8', '#a8442f', '#3a8f9a', '#7a4a9a'];
const SHUT_B = ['#c8402f', '#2f8f4f', '#2c5fa8', '#d08a1f', '#a83a6a'];

export interface Town {
  group: THREE.Group;
  houses: House[];
  windows: THREE.MeshStandardMaterial; // every street window's glass (night: lit)
  winTarget: THREE.MeshStandardMaterial; // the window the truck stops under
  ovenFire: THREE.Group; // flames (scaled per shot)
  ovenGlow: THREE.MeshStandardMaterial;
  ovenLight: THREE.PointLight;
  cart: THREE.Group;
  cartCrate: THREE.Group;
  heroJar: THREE.Group; // the lone jar on the counter (macros)
  priceSign: THREE.Mesh;
  counter: THREE.Mesh;
  counterTex: THREE.Texture[]; // 0: 100, 1: 1000
  pile: THREE.Group;
  bunting: THREE.Group;
  signs: THREE.Group;
  town1Only: THREE.Group;
  town2Group: THREE.Group;
}

function buildHouse(parent: THREE.Group, side: number, z: number, wid: number, h: number, i: number, r: () => number, houses: House[], win: THREE.Material, special?: 'bakery' | 'grocer' | 'roost' | 'win') {
  const g = new THREE.Group();
  parent.add(g);
  const depth = 6;
  const x0 = side * (HALF_W + depth / 2);
  const ca = PAL_A[i % PAL_A.length];
  const cb = PAL_B[(i * 3 + 1) % PAL_B.length];
  const wall = paint('plaster', { base: '#f4ead8', grime: 0, seed: 3 + (i % 4) }).clone() as THREE.MeshStandardMaterial;
  wall.color.set(ca);
  const sa = SHUT_A[i % SHUT_A.length];
  const sb = SHUT_B[(i * 2) % SHUT_B.length];
  const shut = new THREE.MeshStandardMaterial({ color: sa, roughness: 0.6 });
  houses.push({ wall, colors: [ca, cb], shutters: shut, shutterColors: [sa, sb] });
  box(depth, h, wid, wall, g, x0, h / 2, z);
  // the parapet: a lighter cap round the flat roof
  const cap = flat('#fbf3e4', 0.8);
  const fx = side * HALF_W; // the street face
  box(0.32, 0.38, wid + 0.02, cap, g, fx + side * 0.14, h + 0.19, z);
  box(depth, 0.12, wid + 0.04, cap, g, x0, h + 0.02, z);
  box(0.12, 0.14, wid + 0.06, cap, g, fx - side * 0.02, 0.07 + Math.min(1.2, h * 0.3), z, false);
  // the street face: a door, windows with open shutters, maybe a balcony
  const doorM = paint('wood', { base: '#7a4a2a', grime: 0 });
  const face = fx - side * 0.0;
  const out = -side; // the face's outward x direction
  const dz = z + (r() - 0.5) * (wid - 1.6) * 0.6;
  if (special !== 'bakery') {
    box(0.08, 2.05, 1.0, doorM, g, face + out * 0.03, 1.025, dz);
    box(0.1, 0.12, 1.2, cap, g, face + out * 0.05, 2.1, dz, false);
  }
  const floors = h > 5 ? 2 : 1;
  const wins: number[] = [];
  const nW = wid > 4.2 ? 2 : 1;
  for (let k = 0; k < nW; k++) wins.push(z + (nW === 1 ? (dz > z ? -1 : 1) * wid * 0.22 : (k - 0.5) * wid * 0.5));
  const addWin = (wz: number, wy: number, m: THREE.Material) => {
    const frame = flat('#fbf3e4', 0.7);
    box(0.06, 1.05, 0.85, m, g, face + out * 0.02, wy, wz, false);
    box(0.1, 1.2, 0.08, frame, g, face + out * 0.05, wy, wz - 0.46);
    box(0.1, 1.2, 0.08, frame, g, face + out * 0.05, wy, wz + 0.46);
    box(0.12, 0.1, 1.05, frame, g, face + out * 0.06, wy + 0.6, wz);
    box(0.18, 0.08, 1.1, frame, g, face + out * 0.09, wy - 0.6, wz);
    // the shutters, swung open against the wall
    for (const s of [-1, 1]) {
      const sh = box(0.05, 1.05, 0.44, shut, g, face + out * 0.06, wy, wz + s * 0.7);
      sh.rotation.y = 0;
    }
    // an arch over the window
    const arch = mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.08, 24, 1, false, 0, Math.PI), frame, g, face + out * 0.05, wy + 0.62, wz);
    arch.rotation.set(0, 0, Math.PI / 2);
  };
  for (let fl = 0; fl < floors; fl++) {
    const wy = fl === 0 ? 1.55 : 3.9;
    for (const wz of wins) {
      if (fl === 0 && Math.abs(wz - dz) < 1.0) continue;
      if (special === 'bakery' && fl === 0) continue;
      addWin(wz, wy, win);
    }
  }
  if (special === 'win') {
    // the window the truck stops under: its own glass, so only it lights up
    return g;
  }
  return g;
}

export function buildTown(scene: THREE.Scene): Town {
  const group = new THREE.Group();
  scene.add(group);
  const r = rng(91);
  const town1Only = new THREE.Group();
  group.add(town1Only);
  const town2Group = new THREE.Group();
  town2Group.visible = false;
  group.add(town2Group);

  // the street: cobbles between raised pavements, the far end open to the sky
  ground(5.2, 160, paint('cobbles', { base: '#c9b394', grime: 0 }), town1Only, 0, 0, -30);
  const pav = paint('slabs', { base: '#e5d6bc', grime: 0 });
  for (const s of [-1, 1]) {
    const pg = new THREE.BoxGeometry(1.0, 0.14, 160);
    const m = mesh(pg, pav, town1Only, s * 3.1, 0.07, -30, false);
    void m;
    box(0.1, 0.15, 160, flat('#cdbb9c', 0.9), town1Only, s * 2.6, 0.075, -30, false);
  }
  // beyond the end of the street: a low ochre hill line so the sky meets land
  ground(600, 700, flat('#e3c58e', 1), town1Only, 0, -0.02, -100);

  // Town 2 (coastal boardwalk + sea + domes + lighthouse for Bible 18.8 B)
  ground(5.2, 160, paint('wood', { base: '#c98a52', grime: 0 }), town2Group, 0, 0.005, -30);
  const sand = flat('#eed49b', 0.95);
  for (const s of [-1, 1]) {
    box(1.0, 0.14, 160, sand, town2Group, s * 3.1, 0.07, -30, false);
    box(0.1, 0.16, 160, flat('#ffffff', 0.8), town2Group, s * 2.6, 0.08, -30, false);
  }
  ground(600, 700, flat('#1f88b8', 0.35, 0.1), town2Group, 0, -0.02, -100);
  // Lighthouse landmark at the harbor end
  const lhX = -1.6, lhZ = -44;
  const lhWhite = flat('#fbf6ec', 0.7);
  const lhRed = flat('#d83b2d', 0.7);
  mesh(new THREE.CylinderGeometry(1.1, 1.45, 3.2, 20), lhWhite, town2Group, lhX, 1.6, lhZ);
  mesh(new THREE.CylinderGeometry(0.95, 1.1, 2.8, 20), lhRed, town2Group, lhX, 4.6, lhZ);
  mesh(new THREE.CylinderGeometry(0.8, 0.95, 2.8, 20), lhWhite, town2Group, lhX, 7.4, lhZ);
  mesh(new THREE.CylinderGeometry(0.75, 0.8, 1.4, 20), lhRed, town2Group, lhX, 9.5, lhZ);
  mesh(new THREE.CylinderGeometry(0.72, 0.72, 1.1, 16), flat('#ffe88a', 0.2, 0, '#ffd45a', 1.4), town2Group, lhX, 10.75, lhZ, false);
  mesh(new THREE.ConeGeometry(0.95, 1.3, 20), lhRed, town2Group, lhX, 11.95, lhZ);
  const winMat = new THREE.MeshStandardMaterial({ color: '#3a6ea8', roughness: 0.15, metalness: 0.2, emissive: '#ffc070', emissiveIntensity: 0 });
  const winTarget = new THREE.MeshStandardMaterial({ color: '#3a6ea8', roughness: 0.15, metalness: 0.2, emissive: '#ffd080', emissiveIntensity: 0 });
  const houses: House[] = [];
  // the rows: z from +14 down the street; a few named houses for the shots
  let i = 0;
  for (const side of [-1, 1]) {
    let z = 34;
    while (z > -75) {
      const wid = 4.2 + Math.floor(r() * 3) * 0.6;
      const zc = z - wid / 2;
      let h = 3.6 + Math.floor(r() * 4) * 0.9;
      let special: 'bakery' | 'grocer' | 'roost' | 'win' | undefined;
      if (side < 0 && zc < -0.5 && zc > -6.5) special = 'bakery';
      if (side > 0 && zc < 1 && zc > -4.5) special = 'grocer';
      if (side > 0 && Math.abs(zc - ROOST_HOUSE_Z) < wid / 2) {
        special = 'roost';
        h = 4.05;
      }
      if (side < 0 && Math.abs(zc - WIN_HOUSE_Z) < wid / 2) {
        special = 'win';
        h = 5.6;
      }
      const hg = buildHouse(group, side, zc, wid, h, i++, r, houses, winMat, special);
      if (i % 2 === 1) {
        const domeCol = PAL_B[(i * 3) % PAL_B.length];
        const dome = mesh(new THREE.SphereGeometry(wid * 0.34, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), flat(domeCol, 0.65), town2Group, side * (HALF_W + 1.8), h + 0.05, zc);
        dome.scale.y = 0.85;
        mesh(new THREE.SphereGeometry(0.16, 12, 8), flat('#f4c430', 0.3, 0.6), town2Group, side * (HALF_W + 1.8), h + wid * 0.34 * 0.85 + 0.14, zc);
      }
      z -= wid + 0.04;
    }
  }
  // the window the truck stops under (its own glass, so only it lights up), on the left row at z = -15
  {
    const frame = flat('#fbf3e4', 0.7);
    const X = -HALF_W;
    const Z = WIN_TARGET.z;
    const Y = WIN_TARGET.y;
    box(0.07, 1.0, 0.9, winTarget, group, X + 0.04, Y, Z, false);
    box(0.12, 1.16, 0.09, frame, group, X + 0.07, Y, Z - 0.48);
    box(0.12, 1.16, 0.09, frame, group, X + 0.07, Y, Z + 0.48);
    box(0.14, 0.1, 1.06, frame, group, X + 0.08, Y + 0.56, Z);
    box(0.22, 0.09, 1.12, frame, group, X + 0.11, Y - 0.56, Z);
    const sh = new THREE.MeshStandardMaterial({ color: '#e8b23a', roughness: 0.6 });
    for (const s of [-1, 1]) box(0.05, 1.0, 0.42, sh, group, X + 0.08, Y, Z + s * 0.72);
  }
  // ---------------------------------------------------------------- shop signs and awnings
  const signs = new THREE.Group();
  group.add(signs);
  const bakeSign = texMat(signAr([['فرن', 230]], '#fff4dc', '#b5342a', 1024, 400), 0.6);
  plane(2.0, 0.78, bakeSign, signs, -HALF_W + 0.08, 3.05, -3.2, Math.PI / 2);
  const grocSign = texMat(signAr([['بقالة', 210]], '#2f7f3f', '#fff6dc', 1024, 400), 0.6);
  plane(2.0, 0.78, grocSign, signs, HALF_W - 0.08, 3.05, -1.6, -Math.PI / 2);
  // striped awnings (cloth): over the grocer and a couple of others
  const stripes = (a: string, b: string) =>
    canvasTexture(256, 64, (c) => {
      for (let x = 0; x < 256; x += 32) {
        c.fillStyle = (x / 32) % 2 ? a : b;
        c.fillRect(x, 0, 32, 64);
      }
    });
  const awning = (side: number, z: number, w: number, a: string, b: string) => {
    const m = new THREE.MeshStandardMaterial({ map: stripes(a, b), roughness: 0.8, side: THREE.DoubleSide });
    const aw = mesh(new THREE.PlaneGeometry(w, 1.2), m, group, side * (HALF_W - 0.5), 2.45, z);
    aw.rotation.set(-Math.PI / 2, 0, 0);
    aw.rotation.set(0, side * -Math.PI / 2, 0);
    aw.rotateX(-1.0);
    return aw;
  };
  awning(1, -1.6, 3.2, '#2f8f4f', '#fbf3e4');
  awning(-1, -8.5, 3.0, '#e8403a', '#fbf3e4');
  awning(1, -20, 3.0, '#2c5fa8', '#fbf3e4');
  awning(-1, 6.5, 3.0, '#f2b63d', '#fbf3e4');
  // bunting across the street (coloured pennants, no symbols)
  const bunting = new THREE.Group();
  group.add(bunting);
  const penCols = ['#e8403a', '#f2b63d', '#3fa7a0', '#5b8fd8', '#e889b0', '#9ccf5a'];
  for (const bz of [4.5, -6, -18, -31]) {
    const yA = 4.6;
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 20; k++) {
      const u = k / 20;
      pts.push(V(lerp(-HALF_W, HALF_W, u), yA - 0.55 * Math.sin(Math.PI * u), bz));
    }
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.012, 6, false), flat('#4a3a2a'), bunting, 0, 0, 0, false);
    for (let k = 1; k < 20; k++) {
      const p = pts[k];
      const tri = new THREE.Shape();
      tri.moveTo(-0.13, 0);
      tri.lineTo(0.13, 0);
      tri.lineTo(0, -0.3);
      tri.lineTo(-0.13, 0);
      const pm = mesh(new THREE.ShapeGeometry(tri), new THREE.MeshStandardMaterial({ color: penCols[k % penCols.length], roughness: 0.7, side: THREE.DoubleSide }), bunting, p.x, p.y, p.z, false);
      void pm;
    }
  }
  // potted plants and clay water jars by the doors (an Egyptian street touch), a few crates
  const pot = clay('#b8643a', { rough: 0.85, bump: 0.8 });
  const leaf = clay('#3f9a3a', { rough: 0.7 });
  for (const [x, z] of [[-3.25, 7.2], [3.25, 4.5], [-3.25, -12.2], [3.25, -14.8], [-3.25, -24], [3.25, -27]] as [number, number][]) {
    mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.38, 18), pot, group, x, 0.14 + 0.19, z);
    for (let k = 0; k < 5; k++) {
      const l = mesh(new THREE.SphereGeometry(0.2, 14, 10), leaf, group, x + Math.sin(k * 1.3) * 0.12, 0.62 + (k % 2) * 0.12, z + Math.cos(k * 1.3) * 0.12);
      l.scale.set(1, 0.7, 1);
    }
  }
  const qulla = clay('#c98a5a', { rough: 0.85, bump: 0.8 });
  for (const [x, z] of [[3.3, -6.0], [-3.3, 1.6], [3.3, -23]] as [number, number][]) {
    const q = mesh(new THREE.SphereGeometry(0.16, 18, 14), qulla, group, x, 0.14 + 0.15, z);
    q.scale.set(1, 1.1, 1);
    mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.12, 14), qulla, group, x, 0.14 + 0.36, z);
  }

  // ---------------------------------------------------------------- the baker's street oven: a clay dome with a fire mouth
  const ovenM = clay('#d2783f', { rough: 0.85, bump: 1.4, warm: 0.06 });
  const og = new THREE.Group();
  og.position.copy(OVEN);
  og.rotation.y = Math.PI / 2 - 0.35; // its mouth toward the street and the camera
  group.add(og);
  const dome = mesh(new THREE.SphereGeometry(0.85, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2), ovenM, og, 0, 0.55, 0);
  void dome;
  mesh(new THREE.CylinderGeometry(0.9, 0.95, 0.55, 40), clay('#e8d2a8', { rough: 0.9, bump: 1 }), og, 0, 0.275, 0);
  // the mouth: a dark arch in the dome's face with the glow behind
  const ovenGlow = new THREE.MeshStandardMaterial({ color: '#1a0a04', emissive: '#ff7a1a', emissiveIntensity: 2.2, roughness: 1 });
  const mouthG = new THREE.Group();
  mouthG.position.set(0, 0.62, 0.78);
  og.add(mouthG);
  const arch = new THREE.Shape();
  arch.moveTo(-0.28, 0);
  arch.lineTo(0.28, 0);
  arch.lineTo(0.28, 0.22);
  arch.absarc(0, 0.22, 0.28, 0, Math.PI, false);
  arch.lineTo(-0.28, 0);
  mesh(new THREE.ShapeGeometry(arch, 16), ovenGlow, mouthG, 0, 0, 0.02, false);
  const lip = mesh(new THREE.TorusGeometry(0.31, 0.05, 10, 30, Math.PI), ovenM, mouthG, 0, 0.22, 0.03);
  void lip;
  const ovenFire = new THREE.Group();
  ovenFire.position.set(0, 0.0, 0.05);
  mouthG.add(ovenFire);
  const fireCols = ['#ffd23a', '#ff8a1a', '#ff5a1a', '#ffb02a', '#ff7a1a'];
  for (let k = 0; k < 5; k++) {
    const fm = new THREE.MeshBasicMaterial({ color: new THREE.Color(fireCols[k]).multiplyScalar(2.2) });
    const c = mesh(new THREE.ConeGeometry(0.09 + 0.02 * (k % 2), 0.42 + 0.1 * (k % 3), 12), fm, ovenFire, (k - 2) * 0.1, 0.2, 0.04 * (k % 2), false);
    c.layers.set(1);
  }
  // a chimney pipe
  mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.7, 16), flat('#5a4a40', 0.6, 0.3), og, -0.35, 1.55, -0.25);
  // a bread board on a stool next to it
  const bread = clay('#e0a55a', { rough: 0.8, bump: 0.8 });
  rbox(0.7, 0.06, 0.45, 0.02, paint('wood', { base: '#a8743f', grime: 0 }), group, OVEN.x + 0.55, 0.95, OVEN.z + 1.3);
  box(0.08, 0.95, 0.08, flat('#6a4a2a'), group, OVEN.x + 0.55, 0.475, OVEN.z + 1.3);
  for (let k = 0; k < 4; k++) {
    const b = mesh(new THREE.SphereGeometry(0.11, 18, 12), bread, group, OVEN.x + 0.3 + k * 0.16, 1.02, OVEN.z + 1.3 + (k % 2 ? 0.08 : -0.08));
    b.scale.set(1, 0.45, 1);
  }
  const ovenLight = new THREE.PointLight('#ff8a3a', 0, 4, 2);
  ovenLight.position.copy(OVEN).add(V(0.5, 0.8, 0.6));
  group.add(ovenLight);

  // ---------------------------------------------------------------- the grocer's stand: crates of fruit and vegetables
  const gs = new THREE.Group();
  gs.position.copy(GROCER_STAND);
  group.add(gs);
  const crateW = paint('wood', { base: '#c08a55', grime: 0 });
  const fruit: [string, number][] = [['#e8352a', 0.07], ['#ff9a1a', 0.075], ['#5fbf3a', 0.065], ['#f6d23a', 0.06], ['#8a3aa8', 0.065]];
  for (let k = 0; k < 5; k++) {
    const cz = -1.4 + k * 0.62;
    box(0.55, 0.22, 0.56, crateW, gs, 0.1, 0.55 + (k % 2) * 0.0, cz);
    box(0.6, 0.44, 0.06, crateW, gs, 0.1, 0.22, cz);
    const [fc, fr] = fruit[k];
    const fmat = clay(fc, { rough: 0.45, sheen: 0.3, coat: 0.3, bump: 0.2 });
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < 3; b++) mesh(new THREE.SphereGeometry(fr, 14, 10), fmat, gs, 0.1 + (a - 1) * 0.15, 0.7, cz + (b - 1) * 0.15);
  }

  // ---------------------------------------------------------------- the salesman's cart
  const cart = new THREE.Group();
  cart.position.copy(CART);
  group.add(cart);
  const cartW = paint('wood', { base: '#9a5a8a', grime: 0, seed: 5 });
  const trim = clay('#e2b23a', { rough: 0.5, sheen: 0.3, coat: 0.2 });
  box(1.7, 0.5, 0.82, cartW, cart, 0, 0.71, 0);
  rbox(1.82, 0.06, 0.92, 0.02, paint('wood', { base: '#c89a62', grime: 0 }), cart, 0, CART_TOP - 0.03, 0);
  box(1.74, 0.05, 0.86, trim, cart, 0, 0.5, 0);
  for (const s of [-1, 1]) {
    const wh = new THREE.Group();
    wh.position.set(s * 0.95, 0.42, 0);
    cart.add(wh);
    const tyre = mesh(new THREE.TorusGeometry(0.38, 0.05, 10, 32), flat('#3a2a20', 0.8), wh);
    tyre.rotation.y = Math.PI / 2;
    for (let k = 0; k < 6; k++) {
      const sp = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.74, 8), trim, wh);
      sp.rotation.x = (k / 6) * Math.PI;
    }
    mesh(new THREE.SphereGeometry(0.07, 12, 10), trim, wh);
  }
  // the awning on four poles, purple and gold stripes
  for (const [x, z] of [[-0.82, -0.38], [0.82, -0.38], [-0.82, 0.38], [0.82, 0.38]] as [number, number][]) mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 10), trim, cart, x, CART_TOP + 0.65, z);
  const awn = new THREE.MeshStandardMaterial({ map: stripes('#6a2c7e', '#f2c84a'), roughness: 0.8, side: THREE.DoubleSide });
  const top = mesh(new THREE.BoxGeometry(1.95, 0.05, 1.05), awn, cart, 0, CART_TOP + 1.32, 0);
  top.rotation.x = 0.06;
  // scalloped valance at the front
  for (let k = 0; k < 9; k++) {
    const sc = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 16, 1, false, 0, Math.PI), awn, cart, -0.88 + k * 0.22, CART_TOP + 1.29, 0.53, false);
    sc.rotation.set(Math.PI / 2, 0, Math.PI);
  }
  // the crate of jars on the counter, a little pyramid of jars, the lone hero jar
  const cartCrate = makeCrate();
  cartCrate.position.set(-0.4, CART_TOP, -0.12);
  cart.add(cartCrate);
  for (const [x, z, y] of [[0.22, -0.2, 0], [0.42, -0.2, 0], [0.32, -0.2, 0.25]] as [number, number, number][]) {
    const j = makeJar();
    j.position.set(x, CART_TOP + y, z);
    cart.add(j);
  }
  const heroJar = makeJar();
  heroJar.position.set(0.15, CART_TOP, 0.22);
  cart.add(heroJar);
  // the chalk price board (A-frame) on the counter: 10 جنيه
  const chalk = canvasTexture(720, 800, (c) => {
    c.fillStyle = '#2a3a30';
    c.fillRect(0, 0, 720, 800);
    c.strokeStyle = '#c89a62';
    c.lineWidth = 44;
    c.strokeRect(22, 22, 676, 756);
    c.fillStyle = '#fbf7ea';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.direction = 'rtl';
    c.font = '900 330px Cairo';
    c.fillText('10', 360, 300);
    c.font = '900 210px Cairo';
    c.fillText('جنيه', 360, 590);
  });
  const priceSign = mesh(new THREE.PlaneGeometry(0.36, 0.4), texMat(chalk, 0.9), cart, 0.58, CART_TOP + 0.22, 0.3, false);
  priceSign.rotation.set(-0.15, -0.15, 0);
  // the sales counter on the cart's front: 100 then 1000
  const counterTex = ['100', '1000'].map((n) =>
    canvasTexture(1024, 512, (c) => {
      c.fillStyle = '#1e1824';
      c.beginPath();
      c.roundRect(0, 0, 1024, 512, 40);
      c.fill();
      const digits = n.split('');
      const cw = 190;
      const x0 = 512 - (digits.length * cw) / 2;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      digits.forEach((d, k) => {
        c.fillStyle = '#fbf3e4';
        c.beginPath();
        c.roundRect(x0 + k * cw + 10, 70, cw - 20, 372, 20);
        c.fill();
        c.fillStyle = '#c8202a';
        c.fillRect(x0 + k * cw + 10, 252, cw - 20, 6);
        c.fillStyle = '#1e1824';
        c.font = '900 320px Cairo';
        c.fillText(d, x0 + k * cw + cw / 2, 262);
      });
    }),
  );
  const counter = mesh(new THREE.PlaneGeometry(0.66, 0.33), texMat(counterTex[0], 0.6), cart, 0.0, 0.73, 0.415, false);
  // ---------------------------------------------------------------- the money pile (S17)
  const pile = new THREE.Group();
  pile.position.copy(PILE);
  group.add(pile);
  const gold = new THREE.MeshPhysicalMaterial({ color: '#f2b52a', roughness: 0.28, metalness: 0.85, clearcoat: 0.4 });
  mesh(new THREE.ConeGeometry(1.25, 0.75, 40, 1), gold, pile, 0, 0.375, 0);
  const coinG = new THREE.CylinderGeometry(0.06, 0.06, 0.015, 18);
  const coins = new THREE.InstancedMesh(coinG, gold, 260);
  const m4 = new THREE.Matrix4();
  const rr = rng(7);
  for (let k = 0; k < 260; k++) {
    const rad = Math.sqrt(rr()) * 1.45;
    const a = rr() * Math.PI * 2;
    const y = Math.max(0.01, 0.75 * (1 - rad / 1.25)) + 0.01;
    m4.compose(V(Math.cos(a) * rad, y, Math.sin(a) * rad), new THREE.Quaternion().setFromEuler(new THREE.Euler(rr() * 0.9 - 0.45, 0, rr() * 0.9 - 0.45)), V(1, 1, 1));
    coins.setMatrixAt(k, m4);
  }
  coins.castShadow = true;
  coins.receiveShadow = true;
  pile.add(coins);
  // a few sacks of coins round it
  const sack = clay('#d8c09a', { rough: 0.9, bump: 1.4 });
  for (const [x, z, s] of [[-1.1, 0.5, 1], [1.05, 0.65, 0.85], [0.7, -0.9, 1.1]] as [number, number, number][]) {
    const sk = mesh(new THREE.SphereGeometry(0.3 * s, 20, 16), sack, pile, x, 0.26 * s, z);
    sk.scale.set(1, 0.9, 1);
    mesh(new THREE.SphereGeometry(0.11 * s, 12, 10), sack, pile, x, 0.55 * s, z);
  }
  pile.visible = false;

  return { group, houses, windows: winMat, winTarget, ovenFire, ovenGlow, ovenLight, cart, cartCrate, heroJar, priceSign, counter, counterTex, pile, bunting, signs, town1Only, town2Group };
}

// ---------------------------------------------------------------- the rooster (a clay toy, not a bean)
export interface Rooster { group: THREE.Group; head: THREE.Group; beakTop: THREE.Mesh; beakBot: THREE.Mesh; lids: THREE.Mesh[] }
export function buildRooster(scene: THREE.Scene): Rooster {
  const g = new THREE.Group();
  scene.add(g);
  const white = clay('#f6efe2', { rough: 0.6, bump: 0.3 });
  const red = clay('#e0302a', { rough: 0.5, bump: 0.2, coat: 0.2 });
  const yel = clay('#f4b62a', { rough: 0.5, bump: 0.2 });
  const tailC = ['#1f6a5a', '#2a8a6a', '#e0602a', '#1f4a8a'];
  const body = mesh(new THREE.SphereGeometry(0.22, 28, 20), white, g, 0, 0.34, 0);
  body.scale.set(0.85, 0.9, 1.15);
  for (let k = 0; k < 4; k++) {
    const t = mesh(new THREE.SphereGeometry(0.16, 18, 12), clay(tailC[k], { rough: 0.5, coat: 0.25 }), g, 0, 0.52 + k * 0.05, -0.24 - k * 0.03);
    t.scale.set(0.35, 1.1, 0.5);
    t.rotation.x = -0.5 - k * 0.25;
  }
  for (const s of [-1, 1]) {
    const wing = mesh(new THREE.SphereGeometry(0.13, 18, 12), clay('#e9dcc6', { rough: 0.6 }), g, s * 0.17, 0.35, -0.02);
    wing.scale.set(0.35, 0.8, 1.2);
    const leg = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 8), yel, g, s * 0.07, 0.09, 0.02);
    void leg;
    const foot = mesh(new THREE.SphereGeometry(0.04, 10, 8), yel, g, s * 0.07, 0.015, 0.05);
    foot.scale.set(1, 0.4, 1.6);
  }
  const head = new THREE.Group();
  head.position.set(0, 0.56, 0.16);
  g.add(head);
  mesh(new THREE.SphereGeometry(0.11, 22, 16), white, head, 0, 0.06, 0);
  for (let k = 0; k < 3; k++) mesh(new THREE.SphereGeometry(0.045, 12, 10), red, head, 0, 0.17 + (k === 1 ? 0.03 : 0), -0.05 + k * 0.05);
  const wattle = mesh(new THREE.SphereGeometry(0.04, 12, 10), red, head, 0, -0.04, 0.09);
  wattle.scale.set(0.8, 1.4, 0.8);
  const beakTop = mesh(new THREE.ConeGeometry(0.04, 0.1, 12), yel, head, 0, 0.06, 0.14);
  beakTop.rotation.x = Math.PI / 2;
  const beakBot = mesh(new THREE.ConeGeometry(0.032, 0.08, 12), yel, head, 0, 0.035, 0.13);
  beakBot.rotation.x = Math.PI / 2;
  const eyeW = new THREE.MeshPhysicalMaterial({ color: '#fbfaf6', roughness: 0.3, clearcoat: 0.5 });
  const pup = new THREE.MeshPhysicalMaterial({ color: '#1c120e', roughness: 0.25, clearcoat: 0.8 });
  const lids: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.03, 14, 10), eyeW, head, s * 0.07, 0.09, 0.07);
    mesh(new THREE.SphereGeometry(0.016, 10, 8), pup, head, s * 0.082, 0.092, 0.092);
    const lid = mesh(new THREE.SphereGeometry(0.033, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), white, head, s * 0.07, 0.09, 0.07);
    lid.rotation.x = -1.4;
    lids.push(lid);
  }
  g.position.copy(ROOSTER);
  g.rotation.y = -Math.PI / 2 + 0.55; // looking out over the street, toward the camera
  return { group: g, head, beakTop, beakBot, lids };
}

// ---------------------------------------------------------------- the ant (S16, Bible 18.4.6 articulated anatomy)
export interface Ant { group: THREE.Group; legs: THREE.Group[]; antennae: THREE.Group[] }
export function buildAnt(scene: THREE.Scene): Ant {
  const g = new THREE.Group();
  scene.add(g);
  const m = new THREE.MeshPhysicalMaterial({ color: '#381c12', roughness: 0.28, clearcoat: 0.85, clearcoatRoughness: 0.18 });
  const mDark = new THREE.MeshPhysicalMaterial({ color: '#200e08', roughness: 0.35, clearcoat: 0.7 });
  // Segmented gaster (abdomen)
  const g1 = mesh(new THREE.SphereGeometry(0.024, 16, 12), m, g, 0, 0.034, -0.036);
  g1.scale.set(1.0, 0.9, 1.15);
  const g2 = mesh(new THREE.SphereGeometry(0.021, 14, 10), mDark, g, 0, 0.032, -0.052);
  g2.scale.set(0.95, 0.85, 1.1);
  const g3 = mesh(new THREE.ConeGeometry(0.014, 0.022, 12), m, g, 0, 0.03, -0.068);
  g3.rotation.x = -Math.PI / 2;
  // Petiole waist + sculpted thorax
  mesh(new THREE.SphereGeometry(0.007, 10, 8), mDark, g, 0, 0.032, -0.016);
  const thx = mesh(new THREE.SphereGeometry(0.015, 14, 12), m, g, 0, 0.036, 0.0);
  thx.scale.set(0.85, 0.9, 1.35);
  // Head + mandibles + eyes with glint
  const hd = mesh(new THREE.SphereGeometry(0.017, 16, 12), m, g, 0, 0.038, 0.029);
  hd.scale.set(1.05, 0.92, 1.05);
  const eyeM = new THREE.MeshPhysicalMaterial({ color: '#140c0a', roughness: 0.1, clearcoat: 1.0 });
  const glintM = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const antennae: THREE.Group[] = [];
  for (const sd of [-1, 1]) {
    // Compound eye + white glint
    mesh(new THREE.SphereGeometry(0.0052, 10, 8), eyeM, g, sd * 0.013, 0.043, 0.036);
    mesh(new THREE.SphereGeometry(0.0018, 6, 6), glintM, g, sd * 0.0145, 0.045, 0.0405);
    // Mandible
    const mand = mesh(new THREE.ConeGeometry(0.0035, 0.012, 8), mDark, g, sd * 0.006, 0.031, 0.046);
    mand.rotation.set(Math.PI / 2, 0, -sd * 0.35);
    // Elbowed 2-segment antenna
    const antG = new THREE.Group();
    antG.position.set(sd * 0.006, 0.046, 0.04);
    g.add(antG);
    const scape = mesh(new THREE.CylinderGeometry(0.0014, 0.0016, 0.022, 6), mDark, antG, sd * 0.005, 0.009, 0.007);
    scape.rotation.set(0.65, 0, -sd * 0.45);
    const funic = mesh(new THREE.CylinderGeometry(0.001, 0.0014, 0.024, 6), m, antG, sd * 0.012, 0.014, 0.022);
    funic.rotation.set(1.25, 0, -sd * 0.25);
    antennae.push(antG);
  }
  // 6 articulated 3-segment legs (femur, tibia, tarsus)
  const legs: THREE.Group[] = [];
  for (let k = 0; k < 6; k++) {
    const sd = k % 2 ? 1 : -1;
    const row = Math.floor(k / 2); // 0=back, 1=mid, 2=front
    const z = -0.008 + row * 0.009;
    const lg = new THREE.Group();
    lg.position.set(sd * 0.01, 0.03, z);
    g.add(lg);
    // Femur (up and out)
    const femur = mesh(new THREE.CylinderGeometry(0.0018, 0.002, 0.022, 6), mDark, lg, sd * 0.009, 0.006, 0);
    femur.rotation.z = -sd * 1.05;
    // Tibia (down and out)
    const tibia = mesh(new THREE.CylinderGeometry(0.0014, 0.0017, 0.024, 6), m, lg, sd * 0.021, -0.005, 0);
    tibia.rotation.z = sd * 0.35;
    // Tarsus (foot tip on ground)
    const tarsus = mesh(new THREE.CylinderGeometry(0.001, 0.0013, 0.014, 6), mDark, lg, sd * 0.027, -0.02, 0.003);
    tarsus.rotation.set(0.4, 0, sd * 0.8);
    legs.push(lg);
  }
  g.visible = false;
  return { group: g, legs, antennae };
}

// ---------------------------------------------------------------- the warehouse yard and the truck
export interface Truck {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  drums: THREE.Mesh[]; // drum skins (beat)
  beaters: THREE.Object3D[];
  horns: THREE.Object3D[];
  whistles: THREE.Object3D[];
  head: THREE.MeshStandardMaterial;
  cabSeat: THREE.Vector3; // where the driver's feet go (in truck space)
  bedTop: number;
}
export function buildTruck(scene: THREE.Scene): Truck {
  const g = new THREE.Group();
  scene.add(g);
  const red = clay('#d8352a', { rough: 0.45, sheen: 0.2, coat: 0.5, bump: 0.15 });
  const dark = flat('#2a2630', 0.7);
  const chrome = new THREE.MeshPhysicalMaterial({ color: '#d0d4da', roughness: 0.2, metalness: 0.9 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#5a7aa0', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.45 });
  // the cab at the front (+z)
  rbox(2.2, 1.5, 1.7, 0.18, red, g, 0, 1.25, 1.9);
  rbox(2.15, 0.9, 1.3, 0.25, red, g, 0, 2.15, 1.7);
  const ws = mesh(new THREE.PlaneGeometry(1.8, 0.7), glass, g, 0, 2.2, 2.36, false);
  ws.rotation.x = -0.12;
  for (const s of [-1, 1]) {
    const sw = mesh(new THREE.PlaneGeometry(0.9, 0.6), glass, g, s * 1.08, 2.15, 1.7, false);
    sw.rotation.y = s * Math.PI / 2;
  }
  box(2.3, 0.25, 0.2, chrome, g, 0, 0.62, 2.78);
  rbox(1.4, 0.5, 0.1, 0.03, flat('#3a3640', 0.5, 0.4), g, 0, 1.05, 2.76);
  const head = new THREE.MeshStandardMaterial({ color: '#fff7e0', emissive: '#fff2c8', emissiveIntensity: 0.3, roughness: 0.3 });
  for (const s of [-1, 1]) {
    const hl = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 20), head, g, s * 0.8, 1.15, 2.77);
    hl.rotation.x = Math.PI / 2;
  }
  // the bed (flat, low sides) behind
  box(2.3, 0.3, 3.8, dark, g, 0, 0.75, -0.9);
  const sideM = paint('wood', { base: '#e0a23a', grime: 0, seed: 9 });
  for (const s of [-1, 1]) box(0.08, 0.45, 3.8, sideM, g, s * 1.12, 1.12, -0.9);
  box(2.3, 0.45, 0.08, sideM, g, 0, 1.12, -2.78);
  const bedTop = 0.9;
  // wheels
  const wheels: THREE.Object3D[] = [];
  for (const [x, z] of [[-1.05, 1.9], [1.05, 1.9], [-1.05, -1.6], [1.05, -1.6]] as [number, number][]) {
    const w = new THREE.Group();
    w.position.set(x, 0.48, z);
    g.add(w);
    const t = mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.34, 28), flat('#1e1c22', 0.85), w);
    t.rotation.z = Math.PI / 2;
    const hub = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.36, 20), chrome, w);
    hub.rotation.z = Math.PI / 2;
    const bolt = mesh(new THREE.BoxGeometry(0.37, 0.06, 0.3), flat('#8a8a90', 0.4, 0.6), w);
    void bolt;
    wheels.push(w);
  }
  // the load: drums, brass horns, bulb horns, whistles
  const drums: THREE.Mesh[] = [];
  const beaters: THREE.Object3D[] = [];
  const shellC = ['#2c5fa8', '#e8403a', '#f2b63d', '#3fa7a0'];
  const skin = clay('#f4ead2', { rough: 0.8, bump: 0.3 });
  const goldM = new THREE.MeshPhysicalMaterial({ color: '#e8b23a', roughness: 0.25, metalness: 0.85 });
  const drumAt: [number, number, number, number][] = [[-0.55, -0.1, 0.42, 0.55], [0.6, -0.2, 0.5, 0.6], [-0.4, -1.5, 0.38, 0.5], [0.55, -1.9, 0.34, 0.45]];
  drumAt.forEach(([x, z, r, h], k) => {
    const shell = mesh(new THREE.CylinderGeometry(r, r, h, 32), clay(shellC[k], { rough: 0.45, coat: 0.5, bump: 0.1 }), g, x, bedTop + h / 2, z);
    void shell;
    const sk = mesh(new THREE.CylinderGeometry(r * 0.97, r * 0.97, 0.02, 32), skin, g, x, bedTop + h + 0.01, z);
    drums.push(sk);
    for (const yy of [0.04, h - 0.04]) {
      const ring = mesh(new THREE.TorusGeometry(r + 0.01, 0.025, 8, 36), goldM, g, x, bedTop + yy, z);
      ring.rotation.x = Math.PI / 2;
    }
    // a mechanical beater on a post
    const post = new THREE.Group();
    post.position.set(x + r * 0.9, bedTop + h + 0.25, z);
    g.add(post);
    const arm = new THREE.Group();
    post.add(arm);
    const stick = mesh(new THREE.CylinderGeometry(0.018, 0.018, r * 1.1, 8), flat('#7a4a2a'), arm, -r * 0.5, 0, 0);
    stick.rotation.z = Math.PI / 2;
    mesh(new THREE.SphereGeometry(0.06, 12, 10), clay('#f4ead2'), arm, -r * 1.0, 0, 0);
    beaters.push(arm);
  });
  // a step box the salesman stands on to beat the drums
  box(0.55, 0.22, 0.5, paint('wood', { base: '#b07a45', grime: 0 }), g, 0.15, bedTop + 0.11, -1.0);
  // two big brass horns pointing out to the sides, three bulb horns (car horns) on the back board
  const horns: THREE.Object3D[] = [];
  for (const [x, z, ry] of [[-0.85, -2.3, -Math.PI / 2 - 0.3], [0.9, -1.1, Math.PI / 2 + 0.2], [0.0, -2.5, Math.PI]] as [number, number, number][]) {
    const hg = new THREE.Group();
    hg.position.set(x, bedTop + 0.95, z);
    hg.rotation.y = ry;
    g.add(hg);
    const bell = mesh(new THREE.CylinderGeometry(0.42, 0.06, 0.95, 32, 1, true), new THREE.MeshPhysicalMaterial({ color: '#e8b23a', roughness: 0.22, metalness: 0.9, side: THREE.DoubleSide }), hg, 0, 0, 0.45);
    bell.rotation.x = Math.PI / 2;
    mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 10), goldM, hg, 0, -0.45, 0).position.set(0, -0.45, -0.05);
    horns.push(hg);
  }
  for (let k = 0; k < 3; k++) {
    const hb = new THREE.Group();
    hb.position.set(-0.7 + k * 0.7, bedTop + 0.55, -2.82);
    g.add(hb);
    const tr = mesh(new THREE.CylinderGeometry(0.11, 0.025, 0.3, 18, 1, true), new THREE.MeshPhysicalMaterial({ color: '#e8b23a', roughness: 0.25, metalness: 0.85, side: THREE.DoubleSide }), hb, 0, 0.12, 0);
    void tr;
    mesh(new THREE.SphereGeometry(0.1, 16, 12), clay('#1e1c22', { rough: 0.5, coat: 0.4 }), hb, 0, -0.1, 0);
    horns.push(hb);
  }
  // a rack of silver whistles on a pipe at the front of the bed
  const whistles: THREE.Object3D[] = [];
  box(1.9, 0.06, 0.06, chrome, g, 0, bedTop + 0.85, 0.55);
  for (let k = 0; k < 6; k++) {
    const wg = new THREE.Group();
    wg.position.set(-0.8 + k * 0.32, bedTop + 0.95, 0.55);
    g.add(wg);
    const b = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 16), chrome, wg, 0, 0, 0);
    b.rotation.z = Math.PI / 2;
    mesh(new THREE.BoxGeometry(0.06, 0.05, 0.06), chrome, wg, 0.1, 0.03, 0);
    mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6), chrome, wg, 0, -0.12, 0);
    whistles.push(wg);
  }
  return { group: g, wheels, drums, beaters, horns, whistles, head, cabSeat: V(-0.45, 1.15, 1.85), bedTop };
}

export interface Yard { group: THREE.Group; inLight: THREE.PointLight }
export function buildYard(scene: THREE.Scene): Yard {
  const group = new THREE.Group();
  scene.add(group);
  ground(80, 80, paint('slabs', { base: '#8a8478', grime: 0, seed: 4 }), group, YARD.x, 0, YARD.z);
  const corr = canvasTexture(256, 64, (c) => {
    for (let x = 0; x < 256; x++) {
      const v = 0.75 + 0.25 * Math.sin((x / 256) * Math.PI * 16);
      c.fillStyle = `rgb(${Math.round(70 * v)},${Math.round(98 * v)},${Math.round(150 * v)})`;
      c.fillRect(x, 0, 1, 64);
    }
  }, [6, 2]);
  const wallM = new THREE.MeshStandardMaterial({ map: corr, roughness: 0.6, metalness: 0.3 });
  const D = WH_DOOR;
  const W = 12;
  const H = 6;
  const Dd = 10;
  const dw = 4.2;
  const dh = 3.8;
  const zf = D.z; // the front wall's plane
  // the front wall round the door
  box((W - dw) / 2, H, 0.2, wallM, group, D.x - (W + dw) / 4, H / 2, zf);
  box((W - dw) / 2, H, 0.2, wallM, group, D.x + (W + dw) / 4, H / 2, zf);
  box(dw, H - dh, 0.2, wallM, group, D.x, dh + (H - dh) / 2, zf);
  box(0.2, H, Dd, wallM, group, D.x - W / 2, H / 2, zf - Dd / 2);
  box(0.2, H, Dd, wallM, group, D.x + W / 2, H / 2, zf - Dd / 2);
  box(W, H, 0.2, wallM, group, D.x, H / 2, zf - Dd);
  // a pitched roof
  const roofM = flat('#3a3a48', 0.6, 0.3);
  for (const s of [-1, 1]) {
    const rf = box(W / 2 + 0.6, 0.15, Dd + 0.6, roofM, group, D.x + s * W / 4, H + 0.6, zf - Dd / 2);
    rf.rotation.z = -s * 0.2;
  }
  box(W + 0.2, 1.2, 0.2, wallM, group, D.x, H + 0.4, zf);
  // the rolled-up door at the top of the opening, the frame
  const roll = mesh(new THREE.CylinderGeometry(0.28, 0.28, dw + 0.2, 20), flat('#7a8496', 0.5, 0.5), group, D.x, dh + 0.25, zf + 0.25);
  roll.rotation.z = Math.PI / 2;
  const fr = flat('#e2b23a', 0.5);
  box(0.18, dh, 0.25, fr, group, D.x - dw / 2 - 0.09, dh / 2, zf + 0.05);
  box(0.18, dh, 0.25, fr, group, D.x + dw / 2 + 0.09, dh / 2, zf + 0.05);
  // the warm-lit inside: a glowing back wall, some crates
  const back = new THREE.MeshStandardMaterial({ color: '#3a2a20', emissive: '#ffb060', emissiveIntensity: 0.55, roughness: 1 });
  box(W - 0.6, H - 0.4, 0.1, back, group, D.x, H / 2, zf - Dd + 0.2, false);
  const crateM = paint('wood', { base: '#a8743f', grime: 0 });
  for (const [x, z, s] of [[-4, -2, 1], [-4.2, -3.4, 0.9], [4.1, -2.6, 1.1], [3.9, -6, 1], [-3.6, -7, 1.2]] as [number, number, number][]) box(1.1 * s, 1.0 * s, 1.1 * s, crateM, group, D.x + x, 0.5 * s, zf + z);
  // a sign over the door: مخزن
  const st = texMat(signAr([['مخزن', 240]], '#f2c84a', '#2a1a3a', 1024, 380), 0.6, 0.35);
  plane(3.4, 1.26, st, group, D.x, H + 0.4, zf + 0.12);
  // outside: crates, a lamp post with a warm lamp, a low wall and a few dark houses behind
  const inLight = new THREE.PointLight('#ffb060', 0, 14, 1.6);
  inLight.position.set(D.x, 3.2, zf - 2.5);
  group.add(inLight);
  for (let k = 0; k < 6; k++) {
    const hx = D.x - 22 + k * 8.5;
    if (Math.abs(hx - D.x) < 8) continue;
    const hh = 4 + (k % 3) * 1.2;
    box(6, hh, 6, flat(['#5a4a6a', '#4a5a7a', '#6a4a4a'][k % 3], 0.9), group, hx, hh / 2, zf - 8);
    box(0.9, 0.9, 0.08, flat('#2a2a3a', 0.4, 0, '#ffc070', k % 2 ? 0.8 : 0), group, hx + 1, hh - 1.4, zf - 4.96);
  }
  const lampPost = new THREE.Group();
  lampPost.position.set(D.x + 4.5, 0, zf + 4);
  group.add(lampPost);
  mesh(new THREE.CylinderGeometry(0.07, 0.09, 4, 12), flat('#2a2a30', 0.5, 0.5), lampPost, 0, 2, 0);
  const lampM = new THREE.MeshStandardMaterial({ color: '#fff0c8', emissive: '#ffd080', emissiveIntensity: 2.5 });
  mesh(new THREE.SphereGeometry(0.22, 16, 12), lampM, lampPost, 0, 4.1, 0, false);
  const lp = new THREE.PointLight('#ffc880', 4, 12, 1.5);
  lp.position.set(D.x + 4.5, 3.9, zf + 4);
  group.add(lp);
  return { group, inLight };
}

// ---------------------------------------------------------------- the girl's bedroom
export interface Room { group: THREE.Group; lamp: THREE.PointLight; clockFace: THREE.MeshStandardMaterial; winGlow: THREE.Mesh }
export function buildRoom(scene: THREE.Scene): Room {
  const group = new THREE.Group();
  scene.add(group);
  const R = ROOM;
  const W = 4.4;
  const H = 3.0;
  const Dd = 4.4;
  const zf = ROOM_WIN.z; // the front wall's plane
  const wallIn = paint('plaster', { base: '#e8b8d8', grime: 0, seed: 7 });
  const facade = paint('plaster', { base: '#7cc4e8', grime: 0, seed: 8 });
  ground(W, Dd, paint('wood', { base: '#b07a45', grime: 0 }), group, R.x, 0.001, zf - Dd / 2);
  box(W, H, 0.1, wallIn, group, R.x, H / 2, zf - Dd);
  box(0.1, H, Dd, wallIn, group, R.x - W / 2, H / 2, zf - Dd / 2);
  box(0.1, H, Dd, wallIn, group, R.x + W / 2, H / 2, zf - Dd / 2);
  box(W, 0.1, Dd, flat('#f4e6f0', 0.9), group, R.x, H, zf - Dd / 2);
  // the front wall with the window hole (1.4 wide, sill 0.95, head 2.15); outside is the facade colour
  const ww = 1.4;
  const y0 = 0.95;
  const y1 = 2.15;
  const T = 0.22;
  const front = (w: number, h: number, x: number, y: number) => {
    box(w, h, T, facade, group, x, y, zf + T / 2);
    box(w, h, 0.02, wallIn, group, x, y, zf - 0.005);
  };
  front((W - ww) / 2, H, R.x - (W + ww) / 4, H / 2);
  front((W - ww) / 2, H, R.x + (W + ww) / 4, H / 2);
  front(ww, y0, R.x, y0 / 2);
  front(ww, H - y1, R.x, y1 + (H - y1) / 2);
  // the facade beyond the room (so the outside view is a house front at night)
  box(10, 6, T, facade, group, R.x - 7.2, 3, zf + T / 2);
  box(10, 6, T, facade, group, R.x + 7.2, 3, zf + T / 2);
  box(W, 3, T, facade, group, R.x, H + 1.5, zf + T / 2);
  ground(30, 14, paint('slabs', { base: '#9a9080', grime: 0 }), group, R.x, 0, zf + 7);
  // window frame, sill, shutters, curtains
  const frame = flat('#fbf3e4', 0.7);
  box(ww + 0.2, 0.1, T + 0.24, frame, group, R.x, y0 - 0.02, zf + 0.06);
  box(ww + 0.2, 0.1, T + 0.04, frame, group, R.x, y1 + 0.05, zf + T / 2);
  box(0.08, y1 - y0, T + 0.04, frame, group, R.x - ww / 2 - 0.04, (y0 + y1) / 2, zf + T / 2);
  box(0.08, y1 - y0, T + 0.04, frame, group, R.x + ww / 2 + 0.04, (y0 + y1) / 2, zf + T / 2);
  box(0.05, y1 - y0, 0.04, frame, group, R.x, (y0 + y1) / 2, zf + T * 0.6);
  box(ww, 0.04, 0.04, frame, group, R.x, (y0 + y1) / 2 + 0.05, zf + T * 0.6);
  for (const s of [-1, 1]) {
    box(0.5, y1 - y0 + 0.1, 0.05, flat('#2c5fa8', 0.6), group, R.x + s * (ww / 2 + 0.38), (y0 + y1) / 2, zf + T + 0.04);
    const cur = mesh(new THREE.CylinderGeometry(0.16, 0.2, y1 - y0 + 0.4, 14, 1, true), new THREE.MeshStandardMaterial({ color: '#ffd23a', roughness: 0.9, side: THREE.DoubleSide }), group, R.x + s * (ww / 2 + 0.1), (y0 + y1) / 2 + 0.1, zf - 0.15);
    cur.scale.set(1, 1, 0.5);
  }
  // the bed: frame, mattress, blanket, pillow (back left), a nightstand with the lamp
  const bedX = R.x - 1.0;
  const bedZ = zf - 2.6;
  box(1.3, 0.35, 2.1, paint('wood', { base: '#8a5a3a', grime: 0 }), group, bedX, 0.175, bedZ);
  rbox(1.22, 0.2, 2.0, 0.06, flat('#fbf7f0', 0.9), group, bedX, 0.45, bedZ);
  rbox(1.26, 0.1, 1.4, 0.05, flat('#5fbf9a', 0.85), group, bedX, 0.58, bedZ + 0.25);
  rbox(0.7, 0.14, 0.35, 0.06, flat('#ffffff', 0.9), group, bedX, 0.62, bedZ - 0.75);
  box(1.3, 0.9, 0.08, paint('wood', { base: '#8a5a3a', grime: 0 }), group, bedX, 0.45, bedZ - 1.05);
  box(0.5, 0.55, 0.45, paint('wood', { base: '#b07a45', grime: 0 }), group, R.x + 0.4, 0.275, zf - 3.6);
  const lampShade = new THREE.MeshStandardMaterial({ color: '#ffe0a0', emissive: '#ffb050', emissiveIntensity: 1.2, side: THREE.DoubleSide });
  mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.2, 18, 1, true), lampShade, group, R.x + 0.4, 0.82, zf - 3.6, false);
  mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 8), flat('#6a4a2a'), group, R.x + 0.4, 0.65, zf - 3.6);
  const lamp = new THREE.PointLight('#ffb870', 3.5, 7, 1.6);
  lamp.position.set(R.x + 0.4, 0.95, zf - 3.4);
  group.add(lamp);
  // a poster frame and a shelf with toys on the side wall (colour)
  rbox(0.7, 0.9, 0.04, 0.02, flat('#f2b63d', 0.7), group, R.x + W / 2 - 0.06, 1.7, zf - 2.2).rotation.y = Math.PI / 2;
  // the stool under the window the girl stands on to look out
  rbox(0.5, 0.45, 0.42, 0.04, paint('wood', { base: '#c08a55', grime: 0 }), group, R.x, 0.225, zf - 0.38);
  // the digital clock on the sill (inside), its face glowing: 3:00
  const ct = canvasTexture(512, 256, (c) => {
    c.fillStyle = '#120a10';
    c.fillRect(0, 0, 512, 256);
    c.fillStyle = '#ff3a3a';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '900 190px Cairo';
    c.fillText('3:00', 256, 134);
  });
  const clockFace = new THREE.MeshStandardMaterial({ map: ct, emissiveMap: ct, emissive: '#ffffff', emissiveIntensity: 1.6, roughness: 0.4 });
  const cg = new THREE.Group();
  cg.position.copy(CLOCK);
  cg.rotation.y = Math.PI + 0.3; // its face into the room
  group.add(cg);
  rbox(0.3, 0.16, 0.12, 0.03, clay('#e8403a', { rough: 0.4, coat: 0.5 }), cg, 0, 0.08, 0);
  mesh(new THREE.PlaneGeometry(0.24, 0.12), clockFace, cg, 0, 0.085, 0.061, false);
  // the moon's blue glow in the window (seen from inside)
  const winGlow = mesh(new THREE.PlaneGeometry(ww, y1 - y0), new THREE.MeshBasicMaterial({ color: '#4a64c8', transparent: true, opacity: 0.0 }), group, R.x, (y0 + y1) / 2, zf + T + 0.6, false);
  winGlow.layers.set(1);
  return { group, lamp, clockFace, winGlow };
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}
