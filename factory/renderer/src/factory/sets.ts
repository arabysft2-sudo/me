// The factory's set library: generic places in the house look (bright painted 3D, blue sky, clean chunky shapes).
// Each set is built around its own origin (sets sit 400 m apart, so the fog hides the others) with the camera's
// side at +z. Slots are where the cast and props stand, relative to the origin. Built only when a job uses it.
import * as THREE from 'three';
import { boxUVs, paint, planeUVs, Surface } from '../engine/paint';
import { rng } from '../engine/util';
import { buildProp, mat } from './props';
import { EXT_DAY, EXT_NIGHT, INT_DAY, INT_NIGHT, Look, SPACE_LOOK } from './looks';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const SLOTS: Record<string, THREE.Vector3> = {
  center: V(0, 0, 0),
  left: V(-1.25, 0, 0.15),
  right: V(1.25, 0, 0.15),
  back: V(0, 0, -1.9),
  back_left: V(-1.9, 0, -1.6),
  back_right: V(1.9, 0, -1.6),
  front: V(0.2, 0, 1.25),
};

export interface SetDef {
  id: string;
  origin: THREE.Vector3;
  group: THREE.Group;
  interior: boolean;
  /** where a back sign hangs (relative to origin) */
  signBack: THREE.Vector3;
  look(time: string): Look;
  /** a moving part (sea waves, clouds): called each frame */
  tick?(t: number): void;
}

function ground(kind: Surface, w: number, d: number, base?: string, scale = 1) {
  const g = new THREE.PlaneGeometry(w, d);
  planeUVs(g, w, d);
  const m = new THREE.Mesh(g, paint(kind, { base, grime: 0, scale }));
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  return m;
}
function wall(kind: Surface, w: number, h: number, base: string, x: number, y: number, z: number, ry = 0, seed = 1) {
  const g = new THREE.BoxGeometry(w, h, 0.25);
  boxUVs(g, w, h, 0.25, rng(seed));
  const m = new THREE.Mesh(g, paint(kind, { base, grime: 0.15 }));
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function block(w: number, h: number, d: number, color: string, x: number, y: number, z: number, rough = 0.7) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, rough));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function windowPane(w: number, h: number, x: number, y: number, z: number, ry = 0, lit = false) {
  const g = new THREE.Group();
  g.add(block(w + 0.12, h + 0.12, 0.06, '#f4f4f0', 0, 0, 0));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat(lit ? '#ffe9a8' : '#a8dcff', 0.15, 0.1, lit ? '#ffd27a' : '#7ac8ff', lit ? 0.6 : 0.25));
  glass.position.z = 0.035;
  g.add(glass, block(0.05, h, 0.07, '#f4f4f0', 0, 0, 0.01), block(w, 0.05, 0.07, '#f4f4f0', 0, 0, 0.01));
  g.position.set(x, y, z);
  g.rotation.y = ry;
  return g;
}
function hill(r: number, color: string, x: number, z: number, sy = 0.35) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), mat(color, 0.95));
  m.scale.set(1, sy, 1);
  m.position.set(x, 0, z);
  m.receiveShadow = true;
  return m;
}
function put(g: THREE.Group, o: THREE.Object3D, x: number, z: number, ry = 0, s = 1) {
  o.position.set(x, o.position.y, z);
  o.rotation.y = ry;
  o.scale.multiplyScalar(s);
  g.add(o);
  return o;
}
const dayNight = (day: Look, night: Look) => (t: string) => (t === 'night' ? night : day);

// ---------------------------------------------------------------- the sets
const BUILD: Record<string, (g: THREE.Group) => Omit<SetDef, 'id' | 'origin' | 'group'>> = {
  outdoors: (g) => {
    g.add(ground('grass', 160, 160, '#6fbf4a'));
    const path = ground('slabs', 2.2, 40, '#d8c49a');
    path.position.set(0, 0.01, -8);
    g.add(path);
    for (const [r, c, x, z] of [[14, '#5aae3e', -16, -30], [18, '#4c9e36', 14, -38], [10, '#66b84a', 30, -20], [12, '#5aae3e', -32, -16]] as [number, string, number, number][]) g.add(hill(r, c, x, z));
    const r = rng(11);
    for (let i = 0; i < 12; i++) {
      const x = (r() - 0.5) * 30;
      const z = -4 - r() * 16;
      if (Math.abs(x) < 2.5) continue;
      put(g, buildProp('tree', i % 3 ? '#4cae3e' : '#62c24a'), x, z, r() * 6, 0.9 + r() * 0.6);
    }
    for (let i = -6; i <= 6; i++) g.add(block(0.08, 0.7, 0.08, '#f4f4f0', i * 0.9, 0.35, -3.2));
    g.add(block(11, 0.06, 0.05, '#f4f4f0', 0, 0.55, -3.2), block(11, 0.06, 0.05, '#f4f4f0', 0, 0.3, -3.2));
    return { interior: false, signBack: V(0, 1.6, -3.1), look: dayNight(EXT_DAY, EXT_NIGHT) };
  },
  street: (g) => {
    g.add(ground('cobbles', 60, 60, '#a49a8e'));
    const walk = ground('slabs', 60, 3, '#d8d0c4');
    walk.position.set(0, 0.06, -4.3);
    g.add(walk);
    const cols = ['#ffd27a', '#ff9a7a', '#8fd0ff', '#b8e28a', '#f4b0d8', '#ffe8a8'];
    for (let i = -4; i <= 4; i++) {
      const w = 3.2;
      const h = 4 + ((i * 7 + 20) % 3) * 1.2;
      const x = i * w;
      g.add(wall('plaster', w - 0.05, h, cols[(i + 8) % cols.length], x, h / 2, -6.2, 0, i + 20));
      g.add(block(w + 0.2, 0.3, 0.6, '#c8402a', x, h + 0.15, -6.0));
      g.add(windowPane(0.8, 0.9, x - 0.7, h - 1.4, -6.05, 0, false), windowPane(0.8, 0.9, x + 0.7, h - 1.4, -6.05, 0, false));
      g.add(block(0.9, 1.9, 0.1, '#7a4f28', x, 0.95, -6.05));
      g.add(block(1.6, 0.12, 0.6, ['#e2403a', '#2f6fd8', '#3fb34f'][(i + 9) % 3], x, 2.4, -5.8));
    }
    for (const x of [-5, 5]) {
      g.add(block(0.1, 3.2, 0.1, '#2a2f3a', x, 1.6, -3.4));
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), mat('#fff3c0', 0.4, 0, '#ffe38a', 0.8)).translateX(x).translateY(3.25).translateZ(-3.4));
    }
    return { interior: false, signBack: V(0, 3.0, -5.9), look: dayNight(EXT_DAY, EXT_NIGHT) };
  },
  workshop: (g) => {
    g.add(ground('wood', 14, 14, '#b88a5a'));
    g.add(wall('brick', 14, 5, '#b85a40', 0, 2.5, -3.6, 0, 3));
    g.add(wall('brick', 8, 5, '#a8503a', -5.2, 2.5, 0.3, Math.PI / 2, 4));
    g.add(windowPane(1.6, 1.2, 2.6, 2.6, -3.45));
    // workbench + tool wall
    put(g, buildProp('table', '#a06a38'), -2.6, -2.7);
    const board = block(2.6, 1.3, 0.05, '#e8d2a8', -2.6, 2.2, -3.44);
    g.add(board);
    for (let i = 0; i < 5; i++) g.add(block(0.08, 0.45, 0.06, ['#e2403a', '#2f6fd8', '#ffb020', '#3fb34f', '#7a5a3a'][i], -3.6 + i * 0.5, 2.25, -3.4));
    put(g, buildProp('barrel'), 3.8, -2.6);
    put(g, buildProp('crate'), 4.6, -1.6, 0.3);
    put(g, buildProp('gear', '#f2b233'), 4.4, -3.0, 0, 0.9);
    return { interior: true, signBack: V(0, 3.4, -3.42), look: dayNight(INT_DAY, INT_NIGHT) };
  },
  office: (g) => {
    g.add(ground('slabs', 14, 14, '#d8dce4'));
    g.add(wall('plaster', 14, 4.5, '#cfe6f4', 0, 2.25, -3.6, 0, 5));
    g.add(wall('plaster', 8, 4.5, '#b8d8ec', -5.2, 2.25, 0.3, Math.PI / 2, 6));
    for (const x of [-3, 0, 3]) g.add(windowPane(1.8, 1.6, x, 2.4, -3.45));
    put(g, buildProp('desk'), -2.8, -2.2);
    put(g, buildProp('computer'), -2.6, -2.2).position.y = 0.8;
    put(g, buildProp('chair', '#2f6fd8'), -2.6, -1.5, Math.PI);
    put(g, buildProp('desk'), 3.0, -2.2);
    put(g, buildProp('computer'), 3.1, -2.2).position.y = 0.8;
    const plant = new THREE.Group();
    plant.add(block(0.4, 0.45, 0.4, '#c8602a', 0, 0.22, 0), new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), mat('#3fb34f', 0.9)).translateY(0.85));
    put(g, plant, 4.6, -3.0);
    const clock = buildProp('clock', '#2a2f3a');
    clock.position.y = 2.6;
    put(g, clock, 0, -3.42, 0, 0.8);
    return { interior: true, signBack: V(0, 3.7, -3.42), look: dayNight(INT_DAY, INT_NIGHT) };
  },
  lab: (g) => {
    g.add(ground('slabs', 14, 14, '#e4ecee'));
    g.add(wall('plaster', 14, 4.5, '#e6f4ee', 0, 2.25, -3.6, 0, 7));
    g.add(wall('plaster', 8, 4.5, '#d4ece2', -5.2, 2.25, 0.3, Math.PI / 2, 8));
    const bench = block(4.2, 0.9, 0.8, '#f4f4f0', 2.2, 0.45, -3.0);
    g.add(bench, block(4.3, 0.06, 0.85, '#2a2f3a', 2.2, 0.93, -3.0));
    const cols = ['#3fbf6a', '#e2403a', '#3f8fe0', '#ffb020', '#b05ad8'];
    for (let i = 0; i < 5; i++) {
      const b = buildProp('bottle', cols[i]);
      b.position.y = 0.96;
      put(g, b, 0.6 + i * 0.75, -3.0);
    }
    const chalk = block(3.2, 1.6, 0.06, '#2a4a3a', -2.4, 2.3, -3.44);
    g.add(chalk, block(3.35, 0.1, 0.12, '#b88a5a', -2.4, 1.45, -3.4));
    return { interior: true, signBack: V(0.6, 3.1, -3.42), look: dayNight(INT_DAY, INT_NIGHT) };
  },
  hangar: (g) => {
    g.add(ground('slabs', 80, 80, '#c4c0b8', 1.4));
    // the hangar behind: a red building with its big door open, a stripe and the roof's curve
    const H = 7, W = 18, Dp = 10, Z = -16;
    g.add(block(W, H, Dp, '#d84a3a', 0, H / 2, Z));
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(W / 2, W / 2, Dp, 32, 1, false, -Math.PI / 2, Math.PI), mat('#c8402a', 0.6));
    roof.rotation.x = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.scale.set(1, 1, 0.25);
    roof.position.set(0, H, Z);
    g.add(roof);
    g.add(block(11, 5.4, 0.1, '#7c879c', 0, 2.7, Z + Dp / 2 + 0.02));
    g.add(block(11.6, 0.4, 0.3, '#f4f4f0', 0, 5.6, Z + Dp / 2 + 0.1));
    for (const x of [-6.8, 6.8]) g.add(block(2.2, 5.4, 0.2, '#f4f4f0', x, 2.7, Z + Dp / 2 + 0.1));
    for (const [x, z] of [[-30, -26], [30, -30]] as [number, number][]) g.add(block(10, 5, 8, '#e8e4dc', x, 2.5, z));
    const plane = buildProp('plane', '#f4f4f0');
    put(g, plane, 0, -6.5, 0, 1);
    for (let i = -3; i <= 3; i++) g.add(block(0.18, 0.02, 2.2, '#ffd23a', i * 4, 0.012, 0.5));
    put(g, buildProp('crate'), -4.2, -2.2);
    put(g, buildProp('ladder'), 4.0, -3.0, 0.2);
    return { interior: false, signBack: V(0, 6.2, Z + Dp / 2 + 0.3), look: dayNight(EXT_DAY, EXT_NIGHT) };
  },
  room: (g) => {
    g.add(ground('wood', 14, 14, '#c89a6a'));
    g.add(wall('plaster', 14, 4.2, '#ffe2b8', 0, 2.1, -3.6, 0, 9));
    g.add(wall('plaster', 8, 4.2, '#ffd6a0', -5.2, 2.1, 0.3, Math.PI / 2, 10));
    g.add(windowPane(1.6, 1.5, 2.8, 2.2, -3.45));
    const rug = new THREE.Mesh(new THREE.CircleGeometry(2.0, 40), mat('#c8402a', 0.95));
    rug.rotation.x = -Math.PI / 2;
    rug.position.y = 0.012;
    g.add(rug);
    const sofa = new THREE.Group();
    sofa.add(block(2.4, 0.45, 0.9, '#2f6fd8', 0, 0.35, 0), block(2.4, 0.7, 0.25, '#2a5fc0', 0, 0.8, -0.35), block(0.25, 0.6, 0.9, '#2a5fc0', -1.15, 0.5, 0), block(0.25, 0.6, 0.9, '#2a5fc0', 1.15, 0.5, 0));
    put(g, sofa, -1.8, -2.8);
    put(g, buildProp('lamp'), 1.2, -3.0);
    const pic = block(1.0, 0.7, 0.04, '#ffb020', -1.8, 2.6, -3.44);
    g.add(pic);
    return { interior: true, signBack: V(0, 3.2, -3.42), look: dayNight(INT_DAY, INT_NIGHT) };
  },
  sea: (g) => {
    const geo = new THREE.PlaneGeometry(240, 240, 120, 120);
    const water = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#1f8fd8', roughness: 0.25, metalness: 0.05, flatShading: true }));
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.6;
    water.receiveShadow = true;
    g.add(water);
    const base = (geo.attributes.position.array as Float32Array).slice();
    // the deck the cast stands on: a wooden boat
    const deck = new THREE.Group();
    const hull = block(4.2, 1.1, 5.6, '#e2403a', 0, -0.6, -0.4);
    deck.add(hull, block(4.4, 0.12, 5.8, '#f4f4f0', 0, -0.02, -0.4));
    const planks = ground('wood', 4.0, 5.4, '#c89a6a');
    planks.position.set(0, 0.05, -0.4);
    deck.add(planks, block(0.12, 4.2, 0.12, '#7a4f28', 0, 2.1, -2.4));
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.8), new THREE.MeshStandardMaterial({ color: '#fffaf0', side: THREE.DoubleSide, roughness: 0.9 }));
    sail.position.set(1.05, 2.5, -2.4);
    deck.add(sail);
    for (const x of [-2.1, 2.1]) deck.add(block(0.08, 0.5, 5.6, '#7a4f28', x, 0.3, -0.4));
    g.add(deck);
    const isl = hill(10, '#e8d29a', -30, -60, 0.25);
    g.add(isl, hill(6, '#5aae3e', -30, -60, 0.6));
    return {
      interior: false,
      signBack: V(0, 2.0, -2.3),
      look: dayNight({ ...EXT_DAY, fog: '#cfe8f6', clear: '#cfe8f6' }, EXT_NIGHT),
      tick: (t) => {
        const p = geo.attributes.position.array as Float32Array;
        for (let i = 0; i < p.length; i += 3) {
          const x = base[i];
          const y = base[i + 1];
          p[i + 2] = 0.18 * Math.sin(x * 0.35 + t * 1.6) + 0.12 * Math.sin(y * 0.5 + t * 1.1);
        }
        geo.attributes.position.needsUpdate = true;
        geo.computeVertexNormals();
        deck.rotation.z = 0.025 * Math.sin(t * 1.3);
        deck.position.y = 0.04 * Math.sin(t * 1.7);
      },
    };
  },
  desert: (g) => {
    g.add(ground('slabs', 160, 160, '#f0c878', 2));
    for (const [r, x, z] of [[16, -20, -40], [22, 18, -50], [12, 34, -24], [14, -36, -20]] as [number, number, number][]) g.add(hill(r, '#f2c46a', x, z, 0.22));
    const pyr = new THREE.Mesh(new THREE.ConeGeometry(9, 8, 4), mat('#e8b860', 0.9));
    pyr.position.set(-14, 4, -34);
    pyr.rotation.y = Math.PI / 4;
    g.add(pyr);
    const cactus = (x: number, z: number) => {
      const c = new THREE.Group();
      c.add(block(0.35, 1.8, 0.35, '#3fa04a', 0, 0.9, 0), block(0.25, 0.7, 0.25, '#3fa04a', 0.35, 1.2, 0), block(0.25, 0.6, 0.25, '#3fa04a', -0.35, 1.0, 0));
      put(g, c, x, z);
    };
    cactus(-4, -4);
    cactus(5, -6);
    put(g, buildProp('rock'), 3, -2.5);
    return { interior: false, signBack: V(0, 1.8, -3.5), look: dayNight({ ...EXT_DAY, grade: { ...EXT_DAY.grade, warm: 0.03 } }, EXT_NIGHT) };
  },
  space: (g) => {
    const moon = new THREE.Mesh(new THREE.CylinderGeometry(40, 40, 0.5, 64), mat('#c8c4d8', 0.95));
    moon.position.y = -0.25;
    moon.receiveShadow = true;
    g.add(moon);
    const r = rng(5);
    for (let i = 0; i < 10; i++) {
      const c = new THREE.Mesh(new THREE.TorusGeometry(0.6 + r() * 1.2, 0.18, 8, 24), mat('#aaa6bc', 0.95));
      c.rotation.x = -Math.PI / 2;
      c.position.set((r() - 0.5) * 30, 0.02, -3 - r() * 20);
      g.add(c);
    }
    const earth = new THREE.Mesh(new THREE.SphereGeometry(6, 32, 24), mat('#3f8fe0', 0.6, 0, '#2a6ad0', 0.4));
    earth.position.set(10, 14, -60);
    g.add(earth);
    put(g, buildProp('rocket'), -4, -4);
    return { interior: false, signBack: V(0, 1.8, -3.5), look: () => SPACE_LOOK };
  },
};

export const SET_IDS = Object.keys(BUILD);

export function buildSet(scene: THREE.Scene, id: string, index: number): SetDef {
  const key = BUILD[id] ? id : 'outdoors';
  const group = new THREE.Group();
  const origin = V(index * 400, 0, 0);
  group.position.copy(origin);
  const d = BUILD[key](group);
  scene.add(group);
  return { id: key, origin, group, ...d };
}
