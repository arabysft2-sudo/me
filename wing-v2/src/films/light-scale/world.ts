import * as THREE from 'three';
import { clay } from '../../engine/beanCast';
import { paint } from '../../engine/paint';
import { rng } from '../../engine/util';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const SUN_DIR = V(0.55, 0.78, 0.35).normalize();
export const SCALE_POS = V(0.45, 0, 1.35);
export const CART_POS = V(1.65, 0, 0.75);
export const OVEN_POS = V(-2.1, 0, -2.8);
export const GROCER_POS = V(2.05, 0, -1.8);
export const PILE_POS = V(-0.9, 0, 2.2);
export const CLOCK_TOWER_POS = V(-1.2, 0, -32);

const mcache = new Map<string, THREE.MeshStandardMaterial>();
export function flat(color: string, rough = 0.75, metal = 0, emissive?: string, ei = 1) {
  const k = `${color}|${rough}|${metal}|${emissive ?? ''}|${ei}`;
  let m = mcache.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive: emissive ?? '#000000', emissiveIntensity: emissive ? ei : 0 });
    mcache.set(k, m);
  }
  return m;
}
function box(w: number, h: number, d: number, m: THREE.Material, p: THREE.Object3D, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = shadow;
  p.add(o);
  return o;
}
function mesh(geo: THREE.BufferGeometry, m: THREE.Material, p: THREE.Object3D, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = shadow;
  p.add(o);
  return o;
}
function ground(w: number, d: number, m: THREE.Material, p: THREE.Object3D, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
  o.rotation.x = -Math.PI / 2;
  o.position.set(x, y, z);
  o.receiveShadow = true;
  p.add(o);
  return o;
}
function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  draw(c);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function texMat(tex: THREE.Texture, rough = 0.75) {
  return new THREE.MeshStandardMaterial({ map: tex, roughness: rough });
}

export function signAr(lines: [string, number, string?][], bg: string, fg: string, w = 1024, h = 512, border = '#5a3218') {
  const t = canvasTexture(w, h, (c) => {
    c.fillStyle = bg;
    c.beginPath();
    c.roundRect(14, 14, w - 28, h - 28, 30);
    c.fill();
    c.lineWidth = 18;
    c.strokeStyle = border;
    c.stroke();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.direction = 'rtl';
    const step = (h - 60) / lines.length;
    lines.forEach(([txt, sz, col], i) => {
      c.fillStyle = col ?? fg;
      c.font = `900 ${sz}px Cairo`;
      c.fillText(txt, w / 2, 34 + step * (i + 0.5));
    });
  });
  return texMat(t, 0.8);
}

// ---------------------------------------------------------------- Hero Prop: Rigged Wooden Scale (6+ parts, cutaway mechanism)
export interface WoodenScale {
  group: THREE.Group;
  platform: THREE.Group;
  needle: THREE.Group;
  rearPedal: THREE.Mesh;
  sideDoor: THREE.Group;
  lever: THREE.Group;
  bolt: THREE.Mesh;
  spring: THREE.Mesh;
}

export function buildWoodenScale(): WoodenScale {
  const g = new THREE.Group();
  const wood = paint('wood', { base: '#b87a42', grime: 0 });
  const darkWood = paint('wood', { base: '#6e4220', grime: 0 });
  const brass = new THREE.MeshPhysicalMaterial({ color: '#e2b23a', roughness: 0.25, metalness: 0.85, clearcoat: 0.3 });
  const steel = new THREE.MeshPhysicalMaterial({ color: '#8e9aa6', roughness: 0.35, metalness: 0.8 });

  // Base housing (beveled plinth + rear & side walls, openable right side for cutaway)
  box(0.84, 0.06, 0.72, darkWood, g, 0, 0.03, 0);
  box(0.78, 0.24, 0.05, wood, g, 0, 0.18, 0.31);   // front
  box(0.78, 0.24, 0.05, wood, g, 0, 0.18, -0.31);  // back
  box(0.05, 0.24, 0.62, wood, g, -0.365, 0.18, 0); // left wall
  // Corner brass brackets (secondary detail)
  for (const sx of [-0.37, 0.37]) {
    for (const sz of [-0.31, 0.31]) {
      box(0.06, 0.26, 0.06, brass, g, sx, 0.18, sz);
    }
  }

  // Hinged right side door (swings open when Loly pushes it in Shot 20-21)
  const sideDoor = new THREE.Group();
  sideDoor.position.set(0.365, 0.18, -0.31);
  g.add(sideDoor);
  box(0.05, 0.24, 0.62, wood, sideDoor, 0, 0, 0.31);
  box(0.02, 0.08, 0.08, brass, sideDoor, 0.03, 0, 0.52);

  // Top weighing platform (rises when rear pedal pressed)
  const platform = new THREE.Group();
  platform.position.set(0, 0.31, 0);
  g.add(platform);
  box(0.76, 0.045, 0.64, darkWood, platform, 0, 0.022, 0);
  box(0.66, 0.02, 0.54, flat('#e8d4b0', 0.8), platform, 0, 0.05, 0);
  // Footprints painted on top
  for (const sx of [-0.14, 0.14]) {
    mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.008, 16), flat('#4a3020', 0.9), platform, sx, 0.062, 0.02, false);
  }

  // Rear hidden pedal (behind back wall, Makram steps on it with gold sole)
  const rearPedal = box(0.24, 0.035, 0.22, darkWood, g, 0.12, 0.09, -0.44);
  box(0.22, 0.015, 0.06, brass, rearPedal, 0, 0.02, -0.06);

  // Internal cutaway mechanism: wooden lever + brass pivot bolt + loose broken spring
  const lever = new THREE.Group();
  lever.position.set(0.12, 0.12, -0.1);
  g.add(lever);
  box(0.08, 0.04, 0.56, flat('#d49a58', 0.7), lever, 0, 0, -0.06);
  const bolt = mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.14, 16), brass, g, 0.12, 0.12, -0.1);
  bolt.rotation.z = Math.PI / 2;
  const spring = mesh(new THREE.TorusGeometry(0.055, 0.012, 10, 24), steel, g, -0.16, 0.14, 0.05);
  spring.rotation.set(0.4, 0.3, 0.2);

  // Front-left upright dial post + brass dial + red needle (never blocked by customer on platform)
  box(0.09, 0.92, 0.08, darkWood, g, -0.32, 0.50, 0.24);
  const dialGroup = new THREE.Group();
  dialGroup.position.set(-0.32, 1.02, 0.29);
  g.add(dialGroup);
  const bezel = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 36), brass, dialGroup, 0, 0, 0);
  bezel.rotation.x = Math.PI / 2;

  const dialTex = canvasTexture(512, 512, (c) => {
    c.fillStyle = '#fbf5e6';
    c.beginPath();
    c.arc(256, 256, 240, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#3a2214';
    c.lineWidth = 10;
    c.stroke();
    // Tick marks
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 - Math.PI / 2;
      c.strokeStyle = i % 2 === 0 ? '#2a1810' : '#8a7a6a';
      c.lineWidth = i % 2 === 0 ? 8 : 4;
      c.beginPath();
      c.moveTo(256 + Math.cos(a) * 185, 256 + Math.sin(a) * 185);
      c.lineTo(256 + Math.cos(a) * 218, 256 + Math.sin(a) * 218);
      c.stroke();
    }
    c.fillStyle = '#c8202a';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.direction = 'rtl';
    c.font = '900 74px Cairo';
    c.fillText('-10 ك', 155, 220);
    c.fillStyle = '#1e3a5f';
    c.font = '900 58px Cairo';
    c.fillText('5 ث', 355, 220);
    c.fillStyle = '#2a1810';
    c.font = '900 44px Cairo';
    c.fillText('0', 256, 95);
  });
  const face = mesh(new THREE.CircleGeometry(0.215, 36), texMat(dialTex, 0.5), dialGroup, 0, 0, 0.032, false);
  void face;

  const needle = new THREE.Group();
  needle.position.set(0, 0, 0.04);
  dialGroup.add(needle);
  box(0.018, 0.16, 0.012, flat('#d82020', 0.4), needle, 0, 0.065, 0, false);
  mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 16), brass, needle, 0, 0, 0, false).rotation.x = Math.PI / 2;

  return { group: g, platform, needle, rearPedal, sideDoor, lever, bolt, spring };
}

// ---------------------------------------------------------------- Gold Qirsh Foly Coin (with bean emblem)
export function makeBeanCoin(scale = 1) {
  const tex = canvasTexture(256, 256, (c) => {
    c.fillStyle = '#e8b638';
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = '#b88218';
    c.lineWidth = 18;
    c.beginPath();
    c.arc(128, 128, 110, 0, Math.PI * 2);
    c.stroke();
    // Bean emblem
    c.fillStyle = '#c98e1e';
    c.beginPath();
    c.ellipse(128, 128, 36, 62, 0.25, 0, Math.PI * 2);
    c.fill();
  });
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.28, metalness: 0.85 });
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * scale, 0.06 * scale, 0.015 * scale, 24), m);
  c.castShadow = true;
  return c;
}

// ---------------------------------------------------------------- Basbousa the Snail (Easter Egg §21.5)
export function buildBasbousa(scene: THREE.Scene): THREE.Group {
  const g = new THREE.Group();
  scene.add(g);
  const bodyM = clay('#ecd5b0', { rough: 0.7 });
  const shellM = new THREE.MeshPhysicalMaterial({ color: '#e2b23a', roughness: 0.35, clearcoat: 0.4 });
  const body = mesh(new THREE.CapsuleGeometry(0.022, 0.065, 8, 14), bodyM, g, 0, 0.024, 0);
  body.rotation.x = Math.PI / 2;
  const shell = mesh(new THREE.SphereGeometry(0.036, 16, 14), shellM, g, 0, 0.052, -0.01);
  shell.scale.set(0.85, 1.0, 1.05);
  for (const sd of [-1, 1]) {
    mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.024, 6), bodyM, g, sd * 0.01, 0.048, 0.038);
    mesh(new THREE.SphereGeometry(0.004, 8, 6), flat('#1a1414', 0.2), g, sd * 0.01, 0.061, 0.038, false);
  }
  return g;
}

// ---------------------------------------------------------------- Town 1 (Belad El-Fool) + Town 2 (Fishing Village)
const PAL_A = ['#e86a4a', '#f2b63d', '#3fa7a0', '#e889b0', '#5b8fd8', '#f08a3c', '#9ccf5a', '#d9584f'];
const PAL_B = ['#47b4d8', '#f29a5c', '#8ad0c4', '#e65d7c', '#f6c94c', '#5fbf6d', '#c17ad6', '#6c7fe0'];
const SHUT_A = ['#2f7f5f', '#2c5fa8', '#a8442f', '#3a8f9a'];
const SHUT_B = ['#c8402f', '#2f8f4f', '#2c5fa8', '#d08a1f'];

export interface Town {
  group: THREE.Group;
  town1Only: THREE.Group;
  town2Group: THREE.Group;
  houses: { wall: THREE.MeshStandardMaterial; colors: [string, string]; shutters: THREE.MeshStandardMaterial; shutterColors: [string, string] }[];
  scale: WoodenScale;
  priceSign: THREE.Mesh;
  counter: THREE.Mesh;
  counterTex: THREE.Texture[];
  pile: THREE.Group;
  clockMacro: THREE.Group;
  basbousa: THREE.Group;
  signs: THREE.Group;
}

export function buildTown(scene: THREE.Scene): Town {
  const group = new THREE.Group();
  scene.add(group);
  const town1Only = new THREE.Group();
  group.add(town1Only);
  const town2Group = new THREE.Group();
  town2Group.visible = false;
  group.add(town2Group);

  const r = rng(42);
  const HALF_W = 3.6;

  // Town 1 ground: cobbles + sidewalks + distant ochre horizon
  ground(5.2, 160, paint('cobbles', { base: '#c9b394', grime: 0 }), town1Only, 0, 0, -30);
  const pav = paint('slabs', { base: '#e5d6bc', grime: 0 });
  for (const s of [-1, 1]) {
    box(1.0, 0.14, 160, pav, town1Only, s * 3.1, 0.07, -30, false);
    box(0.1, 0.15, 160, flat('#cdbb9c', 0.9), town1Only, s * 2.6, 0.075, -30, false);
  }
  ground(600, 700, flat('#e3c58e', 1), town1Only, 0, -0.02, -100);

  // Town 1 Leaning Clock Tower (6 deg right tilt, clock fixed at 10:10 — §21.4)
  const tower = new THREE.Group();
  tower.position.set(CLOCK_TOWER_POS.x, 0, CLOCK_TOWER_POS.z);
  tower.rotation.z = -0.105; // 6 degrees right tilt
  town1Only.add(tower);
  const tWall = paint('plaster', { base: '#f3d8a8', grime: 0 });
  box(2.6, 10.5, 2.6, tWall, tower, 0, 5.25, 0);
  box(2.9, 0.35, 2.9, flat('#d6a868', 0.8), tower, 0, 10.6, 0);
  mesh(new THREE.ConeGeometry(1.9, 2.6, 4), flat('#b84530', 0.7), tower, 0, 12.0, 0).rotation.y = Math.PI / 4;
  const clock1010 = canvasTexture(512, 512, (c) => {
    c.fillStyle = '#fbf5e6';
    c.beginPath();
    c.arc(256, 256, 236, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#3a2214';
    c.lineWidth = 18;
    c.stroke();
    // 10:10 hands
    c.strokeStyle = '#1a1210';
    c.lineCap = 'round';
    c.lineWidth = 18;
    c.beginPath();
    c.moveTo(256, 256);
    c.lineTo(155, 195); // hour ~10
    c.stroke();
    c.lineWidth = 12;
    c.beginPath();
    c.moveTo(256, 256);
    c.lineTo(355, 175); // minute ~10
    c.stroke();
  });
  mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.12, 32), flat('#3a2214', 0.6), tower, 0, 8.6, 1.32).rotation.x = Math.PI / 2;
  mesh(new THREE.CircleGeometry(0.86, 32), texMat(clock1010, 0.5), tower, 0, 8.6, 1.39, false);

  // Town 2 (Fishing Village — Loop B: boardwalk, sea, boats, lighthouse, domes)
  ground(5.2, 160, paint('wood', { base: '#b87a42', grime: 0 }), town2Group, 0, 0.005, -30);
  for (const s of [-1, 1]) {
    box(1.0, 0.14, 160, flat('#eed49b', 0.95), town2Group, s * 3.1, 0.07, -30, false);
    box(0.1, 0.16, 160, flat('#ffffff', 0.8), town2Group, s * 2.6, 0.08, -30, false);
  }
  ground(600, 700, flat('#1b7aa8', 0.35, 0.1), town2Group, 0, -0.02, -100);
  // Lighthouse at harbor end
  const lhX = -1.5, lhZ = -38;
  mesh(new THREE.CylinderGeometry(1.1, 1.45, 3.2, 20), flat('#fbf6ec', 0.7), town2Group, lhX, 1.6, lhZ);
  mesh(new THREE.CylinderGeometry(0.95, 1.1, 2.8, 20), flat('#d83b2d', 0.7), town2Group, lhX, 4.6, lhZ);
  mesh(new THREE.CylinderGeometry(0.8, 0.95, 2.8, 20), flat('#fbf6ec', 0.7), town2Group, lhX, 7.4, lhZ);
  mesh(new THREE.CylinderGeometry(0.72, 0.72, 1.1, 16), flat('#ffe88a', 0.2, 0, '#ffd45a', 1.4), town2Group, lhX, 9.35, lhZ, false);
  mesh(new THREE.ConeGeometry(0.95, 1.3, 20), flat('#d83b2d', 0.7), town2Group, lhX, 10.55, lhZ);
  // Fishing boats in harbor
  for (const [bx, bz, rot] of [[1.4, -22, 0.25], [-1.8, -26, -0.3]] as [number, number, number][]) {
    const boat = new THREE.Group();
    boat.position.set(bx, 0.25, bz);
    boat.rotation.y = rot;
    town2Group.add(boat);
    box(0.9, 0.35, 2.1, flat('#2f6fb0', 0.7), boat, 0, 0, 0);
    box(0.06, 1.6, 0.06, flat('#7a4a2a', 0.8), boat, 0, 0.9, 0);
  }

  // Houses on both sides
  const houses: Town['houses'] = [];
  const winMat = flat('#3a6ea8', 0.2, 0.2);
  let hi = 0;
  for (const side of [-1, 1]) {
    let z = 24;
    while (z > -48) {
      const wid = 4.2 + Math.floor(r() * 3) * 0.6;
      const zc = z - wid / 2;
      const h = 3.8 + Math.floor(r() * 3) * 0.9;
      const ca = PAL_A[hi % PAL_A.length];
      const cb = PAL_B[(hi * 3 + 1) % PAL_B.length];
      const wall = paint('plaster', { base: '#f4ead8', grime: 0, seed: 3 + (hi % 4) }).clone() as THREE.MeshStandardMaterial;
      wall.color.set(ca);
      const sa = SHUT_A[hi % SHUT_A.length];
      const sb = SHUT_B[(hi * 2) % SHUT_B.length];
      const shut = new THREE.MeshStandardMaterial({ color: sa, roughness: 0.6 });
      houses.push({ wall, colors: [ca, cb], shutters: shut, shutterColors: [sa, sb] });

      const x0 = side * (HALF_W + 3);
      box(6, h, wid, wall, group, x0, h / 2, zc);
      box(0.32, 0.36, wid + 0.02, flat('#fbf3e4', 0.8), group, side * HALF_W + side * 0.14, h + 0.18, zc);
      const face = side * HALF_W;
      const out = -side;
      box(0.08, 2.05, 1.0, flat('#7a4a2a', 0.8), group, face + out * 0.03, 1.025, zc);
      box(0.06, 1.0, 0.85, winMat, group, face + out * 0.02, 1.55, zc + 1.2, false);
      for (const s of [-1, 1]) box(0.05, 1.0, 0.4, shut, group, face + out * 0.06, 1.55, zc + 1.2 + s * 0.65);

      if (hi % 2 === 1) {
        const dome = mesh(new THREE.SphereGeometry(wid * 0.32, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), flat(cb, 0.65), town2Group, side * (HALF_W + 1.8), h + 0.05, zc);
        dome.scale.y = 0.85;
      }
      hi++;
      z -= wid + 0.05;
    }
  }

  // Bunting across street
  const buntCols = ['#e8352a', '#f6c94c', '#3fa7a0', '#4a7de0', '#e86a4a'];
  for (const bz of [4, -3, -10, -18]) {
    for (let k = -6; k <= 6; k++) {
      const m = mesh(new THREE.ConeGeometry(0.16, 0.34, 3), flat(buntCols[(k + 12) % buntCols.length], 0.7), group, k * 0.52, 4.4 - Math.cos(k * 0.2) * 0.25, bz, false);
      m.rotation.z = Math.PI;
    }
  }

  // Baker's oven (left) + Grocer's stand (right) + Shop signs
  const signs = new THREE.Group();
  town1Only.add(signs);
  const ovenG = new THREE.Group();
  ovenG.position.copy(OVEN_POS);
  group.add(ovenG);
  mesh(new THREE.SphereGeometry(0.95, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), flat('#d98a52', 0.85), ovenG, 0, 0.7, 0);
  box(1.9, 0.75, 1.9, flat('#c97a45', 0.9), ovenG, 0, 0.375, 0);
  box(0.1, 0.7, 1.3, signAr([['فرن', 180]], '#fbf3e4', '#b83020'), signs, -3.52, 2.8, -2.8).rotation.y = Math.PI / 2;

  const grocG = new THREE.Group();
  grocG.position.copy(GROCER_POS);
  group.add(grocG);
  box(1.2, 0.85, 2.0, paint('wood', { base: '#a66b38', grime: 0 }), grocG, 0, 0.425, 0);
  box(0.1, 0.7, 1.4, signAr([['بقالة شوقي', 140]], '#fbf3e4', '#2f7f5f'), signs, 3.52, 2.8, -1.8).rotation.y = -Math.PI / 2;

  // Hero Scale
  const scale = buildWoodenScale();
  scale.group.position.copy(SCALE_POS);
  group.add(scale.group);

  // Makram's Cart + Chalk Price Board ("10 قرش فولي") + Counter ("100" / "1000")
  const cart = new THREE.Group();
  cart.position.copy(CART_POS);
  group.add(cart);
  box(1.1, 0.78, 0.68, paint('wood', { base: '#9e6234', grime: 0 }), cart, 0, 0.39, 0);
  const chalkTex = canvasTexture(720, 800, (c) => {
    c.fillStyle = '#24342a';
    c.fillRect(0, 0, 720, 800);
    c.strokeStyle = '#c89a62';
    c.lineWidth = 40;
    c.strokeRect(20, 20, 680, 760);
    c.fillStyle = '#fbf7ea';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.direction = 'rtl';
    c.font = '900 280px Cairo';
    c.fillText('10', 360, 240);
    c.font = '900 130px Cairo';
    c.fillText('قرش فولي', 360, 560);
  });
  const priceSign = mesh(new THREE.PlaneGeometry(0.42, 0.46), texMat(chalkTex, 0.9), cart, -0.1, 1.02, 0.25, false);
  const coinOnCart = makeBeanCoin(1.4);
  coinOnCart.position.set(0.28, 0.8, 0.22);
  coinOnCart.rotation.x = Math.PI / 2;
  cart.add(coinOnCart);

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
        c.font = '900 240px Inter';
        c.fillText(d, x0 + k * cw + cw / 2, 265);
      });
    }),
  );
  const counter = mesh(new THREE.PlaneGeometry(0.65, 0.34), texMat(counterTex[0], 0.6), cart, -0.1, 0.45, 0.35, false);

  // Gold Qirsh Foly Pile (Shot 15)
  const pile = new THREE.Group();
  pile.position.copy(PILE_POS);
  pile.visible = false;
  group.add(pile);
  mesh(new THREE.ConeGeometry(1.15, 0.68, 24), flat('#e8b638', 0.3, 0.8), pile, 0, 0.34, 0);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const cc = makeBeanCoin(1.1);
    cc.position.set(Math.cos(a) * 0.75, 0.04 + (i % 3) * 0.03, Math.sin(a) * 0.75);
    pile.add(cc);
  }

  // Macro 3:00 Clock (Shot 17)
  const clockMacro = new THREE.Group();
  clockMacro.position.set(-40, 2.0, 0);
  scene.add(clockMacro);
  const clock300 = canvasTexture(512, 512, (c) => {
    c.fillStyle = '#fbf5e6';
    c.beginPath();
    c.arc(256, 256, 236, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#6e4220';
    c.lineWidth = 22;
    c.stroke();
    c.fillStyle = '#2a1810';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '900 72px Inter';
    c.fillText('12', 256, 75);
    c.fillText('3', 435, 256);
    c.fillText('6', 256, 435);
    c.fillText('9', 75, 256);
    c.strokeStyle = '#1a1210';
    c.lineCap = 'round';
    c.lineWidth = 18;
    c.beginPath();
    c.moveTo(256, 256);
    c.lineTo(365, 256); // 3
    c.stroke();
    c.lineWidth = 12;
    c.beginPath();
    c.moveTo(256, 256);
    c.lineTo(256, 115); // 12
    c.stroke();
  });
  mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.1, 36), flat('#6e4220', 0.6), clockMacro, 0, 0, 0).rotation.x = Math.PI / 2;
  mesh(new THREE.CircleGeometry(0.43, 36), texMat(clock300, 0.5), clockMacro, 0, 0, 0.055, false);

  // Basbousa Easter Egg Snail (§21.5)
  const basbousa = buildBasbousa(scene);
  basbousa.position.set(-1.35, 0.0, 3.6);
  basbousa.scale.setScalar(1.25);

  return { group, town1Only, town2Group, houses, scale, priceSign, counter, counterTex, pile, clockMacro, basbousa, signs };
}
